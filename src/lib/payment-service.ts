import { createClient } from '@supabase/supabase-js';
import { getRazorpayClient, verifyPaymentSignature, verifyWebhookSignature, getRazorpayConfigStatus } from './razorpay';
import {
  PaymentOrder,
  PaymentTransaction,
  TeacherEarningsItem,
  StudentPaymentHistoryItem,
  AdminPaymentAnalytics,
  SubscriptionPackageType,
  MonetizationScope,
  SubscriptionDuration,
} from '@/types';
import { MonetizationService, calculateCommission } from './monetization-service';
import { decomposeStudentPayment } from './pricing-calculator';
import {
  canonicalizeDuration,
  formatDurationLabel,
  validateSubscriptionDuration,
} from './duration-utils';

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

// Fallback pricing configuration in paise (1 INR = 100 paise)
export const DEFAULT_PACKAGE_PRICES_PAISE: Record<string, number> = {
  entire_channel: 99900,  // ₹999.00
  particular_class: 69900, // ₹699.00
  class_subject: 49900,    // ₹499.00
  single_exam: 19900,      // ₹199.00
};

export const PaymentService = {
  /**
   * Determine authoritative server-side pricing for an item.
   * Checks database pricing_plans table first; falls back to standard tier pricing.
   */
  async validatePricing(params: {
    itemType: 'course' | 'exam' | 'chapter';
    itemId: string;
    packageType?: SubscriptionPackageType | 'single_exam' | null;
    scope?: MonetizationScope;
    duration?: SubscriptionDuration;
    subjectName?: string | null;
    unitId?: string | null;
  }): Promise<{
    amountPaise: number;
    teacherBasePaise?: number;
    platformFeePaise?: number;
    currency: string;
    isFree: boolean;
    title: string;
    teacherId: string | null;
  }> {
    const supabase = getAdminClient();

    // If scope is explicitly provided, use MonetizationService authoritative price
    if (params.scope) {
      if (!params.duration) {
        throw new Error('Subscription duration is required to determine pricing.');
      }
      const authPrice = await MonetizationService.getAuthoritativePrice({
        channelId: params.itemId,
        scope: params.scope,
        duration: params.duration,
        subjectName: params.subjectName,
        unitId: params.unitId,
      });

      return {
        amountPaise: authPrice.amountPaise,
        teacherBasePaise: authPrice.teacherBasePaise,
        platformFeePaise: authPrice.platformFeePaise,
        currency: authPrice.currency,
        isFree: authPrice.isFree,
        title: authPrice.title,
        teacherId: authPrice.teacherId,
      };
    }

    // 1. Fetch item details (channel or quiz)
    let title = 'Platform Educational Item';
    let teacherId: string | null = null;

    if (params.itemType === 'course' || params.itemType === 'chapter') {
      const { data: channel } = await supabase
        .from('channels')
        .select('id, name, teacher_id')
        .eq('id', params.itemId)
        .single();

      if (!channel) {
        throw new Error('Course/Channel not found.');
      }
      title = channel.name;
      teacherId = channel.teacher_id;
    } else if (params.itemType === 'exam') {
      const { data: quiz } = await supabase
        .from('quizzes')
        .select('id, title, channel_id, channel:channels(teacher_id)')
        .eq('id', params.itemId)
        .single();

      if (!quiz) {
        throw new Error('Exam not found.');
      }
      title = quiz.title;
      const ch = Array.isArray(quiz.channel) ? quiz.channel[0] : quiz.channel;
      teacherId = ch?.teacher_id || null;
    }

    // 2. Check if admin configured custom pricing in pricing_plans
    try {
      const { data: customPlan } = await supabase
        .from('pricing_plans')
        .select('*')
        .eq('item_type', params.itemType === 'chapter' ? 'course' : params.itemType)
        .eq('item_id', params.itemId)
        .eq('is_active', true)
        .maybeSingle();

      if (customPlan) {
        return {
          amountPaise: customPlan.is_free ? 0 : Number(customPlan.amount_paise),
          currency: customPlan.currency || 'INR',
          isFree: Boolean(customPlan.is_free),
          title,
          teacherId,
        };
      }
    } catch {
      // If table query fails, continue to package-based pricing
    }

    // 3. Fallback to package-tier pricing
    const pkg = params.packageType || 'entire_channel';
    const amountPaise = DEFAULT_PACKAGE_PRICES_PAISE[pkg] ?? 99900;

    return {
      amountPaise,
      currency: 'INR',
      isFree: false,
      title,
      teacherId,
    };
  },

  /**
   * Create a payment order.
   * Validates duplicate enrollments, handles free courses directly,
   * supports channel, subject, and chapter scopes, and creates a Razorpay order for paid content.
   */
  async createPaymentOrder(params: {
    studentId: string;
    itemType: 'course' | 'exam' | 'chapter';
    itemId: string;
    packageType?: SubscriptionPackageType | 'single_exam' | null;
    classId?: string | null;
    subjectName?: string | null;
    scope?: MonetizationScope;
    duration?: SubscriptionDuration;
    unitId?: string | null;
  }): Promise<{
    isFree: boolean;
    orderId?: string;
    internalOrderId: string;
    amountPaise: number;
    currency: string;
    keyId?: string;
    itemName: string;
  }> {
    const supabase = getAdminClient();
    const scope = params.scope || (params.itemType === 'chapter' ? 'chapter' : 'channel');
    if (!['channel', 'subject', 'chapter'].includes(scope)) {
      throw new Error(`Invalid monetization scope: "${scope}".`);
    }
    if ((params.itemType === 'course' || params.itemType === 'chapter') && !params.duration) {
      throw new Error('Subscription duration is required for course or chapter subscriptions.');
    }
    const duration = params.duration ? canonicalizeDuration(params.duration) : (undefined as unknown as SubscriptionDuration);

    // 1. Check for active enrollment for the exact scope (Renewal policy: active enrollments may renew/extend)
    let isRenewal = false;
    if (params.itemType === 'course' || params.itemType === 'chapter') {
      const targetPackageType = scope === 'channel' ? 'entire_channel' : 'class_subject';
      let renewalQuery = supabase
        .from('channel_subscriptions')
        .select('id, status, expires_at')
        .eq('student_id', params.studentId)
        .eq('channel_id', params.itemId)
        .eq('package_type', targetPackageType)
        .eq('status', 'active')
        .gt('expires_at', new Date().toISOString());

      if (scope === 'subject' && params.subjectName) {
        renewalQuery = renewalQuery.eq('subject_name', params.subjectName);
      } else if (scope === 'chapter' && params.unitId) {
        renewalQuery = renewalQuery.eq('unit_id', params.unitId);
      }

      const { data: existingSub } = await renewalQuery.limit(1).maybeSingle();
      if (existingSub) {
        isRenewal = true;
      }
    }

    // 2. Compute authoritative server price
    const pricing = await this.validatePricing({
      itemType: params.itemType,
      itemId: params.itemId,
      packageType: params.packageType,
      scope,
      duration: duration as SubscriptionDuration,
      subjectName: params.subjectName,
      unitId: params.unitId,
    });

    // 3. Handle Free Course / Exam / Chapter directly
    if (pricing.isFree || pricing.amountPaise === 0) {
      // Create completed internal order
      const { data: freeOrder, error: orderErr } = await supabase
        .from('payment_orders')
        .insert({
          student_id: params.studentId,
          razorpay_order_id: `free_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          item_type: params.itemType === 'chapter' ? 'course' : params.itemType,
          item_id: params.itemId,
          package_type: params.packageType || 'entire_channel',
          class_id: params.classId || null,
          subject_name: params.subjectName || null,
          amount_paise: 0,
          currency: 'INR',
          status: 'paid',
          metadata: {
            is_free: true,
            scope,
            duration,
            subject_name: params.subjectName || null,
            unit_id: params.unitId || null,
            teacher_id: pricing.teacherId,
          },
        })
        .select()
        .single();

      if (orderErr || !freeOrder) {
        console.error('[PaymentService] Error creating free order:', orderErr);
        throw new Error('Failed to record free enrollment order. Please try again.');
      }

      // Activate subscription entitlement immediately
      if (params.itemType === 'course' || params.itemType === 'chapter') {
        await MonetizationService.grantEntitlement({
          studentId: params.studentId,
          channelId: params.itemId,
          scope,
          duration: duration as SubscriptionDuration,
          subjectName: params.subjectName,
          unitId: params.unitId,
          orderId: freeOrder.id,
        });
      }

      return {
        isFree: true,
        internalOrderId: freeOrder.id,
        amountPaise: 0,
        currency: 'INR',
        itemName: pricing.title,
      };
    }

    // 4. Paid Item: Initialize Razorpay SDK
    const rzp = getRazorpayClient();
    const configStatus = getRazorpayConfigStatus();

    if (!rzp || !configStatus.isConfigured) {
      throw new Error(
        'Razorpay payment gateway credentials are not configured on the server. Please add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.'
      );
    }

    // 5. Create Razorpay order via official SDK
    const shortReceipt = `rcpt_${Date.now().toString().slice(-8)}_${Math.random().toString(36).substring(2, 5)}`;
    let rzpOrder: any;

    try {
      rzpOrder = await rzp.orders.create({
        amount: pricing.amountPaise,
        currency: pricing.currency,
        receipt: shortReceipt,
        notes: {
          studentId: params.studentId,
          itemType: params.itemType,
          itemId: params.itemId,
          packageType: params.packageType || 'entire_channel',
        },
      });
    } catch (rzpErr: any) {
      console.error('[Razorpay Order Creation Error]:', rzpErr);
      throw new Error(
        `Failed to initialize payment with Razorpay: ${rzpErr?.error?.description || rzpErr?.message || 'Provider API error'}`
      );
    }

    // 6. Persist internal order in payment_orders
    const { data: dbOrder, error: dbOrderErr } = await supabase
      .from('payment_orders')
      .insert({
        student_id: params.studentId,
        razorpay_order_id: rzpOrder.id,
        item_type: params.itemType === 'chapter' ? 'course' : params.itemType,
        item_id: params.itemId,
        package_type: params.packageType || 'entire_channel',
        class_id: params.classId || null,
        subject_name: params.subjectName || null,
        amount_paise: pricing.amountPaise,
        currency: pricing.currency,
        status: 'created',
        metadata: {
          receipt: shortReceipt,
          item_title: pricing.title,
          teacher_id: pricing.teacherId,
          teacher_base_paise: pricing.teacherBasePaise,
          platform_fee_paise: pricing.platformFeePaise,
          student_total_paise: pricing.amountPaise,
          scope,
          duration,
          plan_name: pricing.title,
          subject_name: params.subjectName || null,
          unit_id: params.unitId || null,
          is_renewal: isRenewal,
        },
      })
      .select()
      .single();

    if (dbOrderErr || !dbOrder) {
      console.error('[PaymentService] Failed saving payment_orders record:', dbOrderErr?.message);
      throw new Error('Failed to initialize payment order record. Please try again.');
    }

    const publicPublicId =
      process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID;

    return {
      isFree: false,
      orderId: rzpOrder.id,
      internalOrderId: dbOrder?.id || rzpOrder.id,
      amountPaise: pricing.amountPaise,
      currency: pricing.currency,
      keyId: publicPublicId,
      itemName: pricing.title,
    };
  },

  /**
   * Verify a completed Razorpay payment using HMAC SHA256 signature verification.
   * Ensures idempotency: will not double-grant entitlement or double-count earnings.
   */
  async verifyPayment(params: {
    studentId: string;
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }): Promise<{
    success: boolean;
    message: string;
    orderId: string;
    expiresAt?: string;
    startsAt?: string;
    durationDays?: number;
    duration?: string;
  }> {
    const supabase = getAdminClient();

    // 1. Verify Cryptographic Signature
    const isValid = verifyPaymentSignature({
      orderId: params.razorpay_order_id,
      paymentId: params.razorpay_payment_id,
      signature: params.razorpay_signature,
    });

    if (!isValid) {
      console.error('[Payment Verification] Signature mismatch for order:', params.razorpay_order_id);
      throw new Error('Invalid Razorpay payment signature. Tampering detected or invalid secret key.');
    }

    // 2. Fetch the corresponding internal order
    const { data: order, error: orderErr } = await supabase
      .from('payment_orders')
      .select('*')
      .eq('razorpay_order_id', params.razorpay_order_id)
      .maybeSingle();

    if (orderErr || !order) {
      console.error('[Payment Verification] Order not found for rzp_order_id:', params.razorpay_order_id);
      throw new Error('Payment order record not found in system.');
    }

    // 3. Authorization check: Order belongs to student
    if (order.student_id !== params.studentId) {
      console.error('[Payment Verification] Student mismatch:', { orderStudent: order.student_id, current: params.studentId });
      throw new Error('Unauthorized: This payment order does not belong to your account.');
    }

    // 4. Idempotency Check: Verify reused razorpay_payment_id belongs to THIS order and student
    const { data: existingTrans } = await supabase
      .from('payment_transactions')
      .select('id, order_id, student_id, status')
      .eq('razorpay_payment_id', params.razorpay_payment_id)
      .maybeSingle();

    if (existingTrans) {
      if (existingTrans.order_id !== order.id || existingTrans.student_id !== params.studentId) {
        console.error('[Payment Verification] Reused payment ID mismatch:', {
          existingOrder: existingTrans.order_id,
          currentOrder: order.id,
        });
        throw new Error('Payment ID is already associated with a different order.');
      }

      if (existingTrans.status === 'captured') {
        return {
          success: true,
          message: 'Payment was already verified and processed.',
          orderId: order.id,
        };
      }
    }

    // 5. Query Razorpay API to authoritatively confirm status, order_id, amount, and currency
    const rzp = getRazorpayClient();
    if (!rzp) {
      throw new Error('Payment gateway client is not configured for server-side verification.');
    }

    let pDetails: any;
    try {
      pDetails = await rzp.payments.fetch(params.razorpay_payment_id);
    } catch (e: any) {
      console.error('[Payment Verification] Razorpay API fetch failed:', e?.message || e);
      throw new Error('Could not confirm payment status with Razorpay. Please retry verification shortly.');
    }

    if (!pDetails || pDetails.status !== 'captured') {
      throw new Error(
        `Payment has not been captured yet (status: ${pDetails?.status || 'unknown'}). Access cannot be granted.`
      );
    }
    if (pDetails.order_id !== order.razorpay_order_id) {
      throw new Error('Payment order ID mismatch with Razorpay records.');
    }
    const expectedAmount = Number(order.amount_paise);
    const actualAmount = Number(pDetails.amount);
    if (!Number.isFinite(actualAmount) || actualAmount !== expectedAmount) {
      throw new Error('Payment amount does not match the expected order amount.');
    }
    const expectedCurrency = String(order.currency || 'INR').toUpperCase();
    const actualCurrency = String(pDetails.currency || '').toUpperCase();
    if (actualCurrency !== expectedCurrency) {
      throw new Error('Payment currency does not match the expected order currency.');
    }

    const paymentMethod = pDetails.method || 'online';
    const verifiedAtIso = new Date().toISOString();

    // 6. Record Payment Transaction (idempotent under concurrent requests)
    let trans: any = null;
    if (existingTrans) {
      const { data: updatedTrans } = await supabase
        .from('payment_transactions')
        .update({
          razorpay_signature: params.razorpay_signature,
          amount_paise: actualAmount,
          currency: actualCurrency,
          status: 'captured',
          method: paymentMethod,
          verified_at: verifiedAtIso,
          verification_source: 'api',
          updated_at: verifiedAtIso,
        })
        .eq('id', existingTrans.id)
        .select()
        .single();
      trans = updatedTrans || existingTrans;
    } else {
      const { data: insertedTrans, error: transErr } = await supabase
        .from('payment_transactions')
        .insert({
          order_id: order.id,
          razorpay_payment_id: params.razorpay_payment_id,
          razorpay_order_id: params.razorpay_order_id,
          razorpay_signature: params.razorpay_signature,
          student_id: params.studentId,
          amount_paise: actualAmount,
          currency: actualCurrency,
          status: 'captured',
          method: paymentMethod,
          verified_at: verifiedAtIso,
          verification_source: 'api',
        })
        .select()
        .single();

      if (transErr) {
        if (transErr.code === '23505') {
          const { data: raceTrans } = await supabase
            .from('payment_transactions')
            .select('id, order_id, student_id, status')
            .eq('razorpay_payment_id', params.razorpay_payment_id)
            .maybeSingle();

          if (!raceTrans || raceTrans.order_id !== order.id || raceTrans.student_id !== params.studentId) {
            throw new Error('Payment ID conflict detected for a different order.');
          }
          trans = raceTrans;
        } else {
          console.error('[Payment Verification] Failed inserting transaction:', transErr.message);
          throw new Error('Failed to record verified payment transaction.');
        }
      } else {
        trans = insertedTrans;
      }
    }

    // 7. Update Order status to 'paid'
    const { error: orderUpdateErr } = await supabase
      .from('payment_orders')
      .update({
        status: 'paid',
        updated_at: verifiedAtIso,
      })
      .eq('id', order.id);

    if (orderUpdateErr) {
      console.error('[Payment Verification] Failed updating order status:', orderUpdateErr.message);
      throw new Error('Failed to update payment order status.');
    }

    // 8. Grant Entitlement using MonetizationService with strict validated dynamic duration
    let grantedEntitlement: any = null;
    let purchasedDuration: string | undefined;
    if (order.item_type === 'course' || order.metadata?.scope) {
      const scope: MonetizationScope = order.metadata?.scope || 'channel';
      purchasedDuration = canonicalizeDuration(order.metadata?.duration);

      grantedEntitlement = await MonetizationService.grantEntitlement({
        studentId: order.student_id,
        channelId: order.item_id,
        scope,
        duration: purchasedDuration as SubscriptionDuration,
        subjectName: order.metadata?.subject_name || order.subject_name,
        unitId: order.metadata?.unit_id || null,
        orderId: order.id,
        transactionId: trans?.id,
        verifiedAt: new Date(verifiedAtIso),
      });
    }

    // 8b. Record in payments table (idempotent best-effort mirror)
    if (trans?.id) {
      try {
        await supabase.from('payments').insert({
          id: trans.id,
          student_id: params.studentId,
          channel_id: order.item_id,
          razorpay_order_id: params.razorpay_order_id,
          razorpay_payment_id: params.razorpay_payment_id,
          amount: actualAmount,
          currency: actualCurrency,
          status: 'captured',
          created_at: verifiedAtIso,
        });
      } catch (payErr: any) {
        console.warn('[PaymentService] payments table insertion notice:', payErr.message);
      }
    }

    // 9. Allocate Teacher Earnings (80% educator, 20% platform commission)
    const teacherId = order.metadata?.teacher_id;
    if (teacherId && trans?.id) {
      await this.allocateTeacherEarnings({
        teacherId,
        orderId: order.id,
        transactionId: trans.id,
        grossAmountPaise: actualAmount,
      });
    }

    return {
      success: true,
      message: 'Payment verified successfully. Channel subscription unlocked!',
      orderId: order.id,
      expiresAt: grantedEntitlement?.expires_at,
      startsAt: grantedEntitlement?.starts_at,
      duration: purchasedDuration,
    };
  },

  /**
   * Process Razorpay webhooks according to official documentation.
   * Handles payment.captured, order.paid, payment.failed, and refund.processed.
   */
  async processWebhook(params: {
    rawBody: string;
    signature: string;
    eventIdHeader?: string | null;
  }): Promise<{
    processed: boolean;
    event?: string;
    reason?: string;
  }> {
    const supabase = getAdminClient();

    // 1. Verify Webhook Signature
    const isValid = verifyWebhookSignature({
      rawBody: params.rawBody,
      signature: params.signature,
    });

    if (!isValid) {
      console.error('[Razorpay Webhook] Invalid webhook signature detected.');
      throw new Error('Invalid Razorpay webhook signature.');
    }

    // 2. Parse event payload
    let eventPayload: any;
    try {
      eventPayload = JSON.parse(params.rawBody);
    } catch {
      throw new Error('Invalid JSON payload in webhook body.');
    }

    const eventType = eventPayload.event;
    const entityId =
      eventPayload.payload?.payment?.entity?.id ||
      eventPayload.payload?.refund?.entity?.id ||
      eventPayload.payload?.order?.entity?.id ||
      '';
    const eventId =
      (params.eventIdHeader && params.eventIdHeader.trim()) ||
      eventPayload.event_id ||
      eventPayload.id ||
      (eventType && entityId ? `${eventType}:${entityId}` : '');

    if (!eventId) {
      throw new Error('Webhook event is missing a deduplication identifier.');
    }

    // 3. Atomic Deduplication Check via payment_webhook_events table
    try {
      const { error: eventInsertErr } = await supabase.from('payment_webhook_events').insert({
        event_id: eventId,
        event_type: eventType,
        payload: eventPayload,
        processed: false,
      });

      if (eventInsertErr) {
        if (eventInsertErr.code === '23505') {
          const { data: existingEvent } = await supabase
            .from('payment_webhook_events')
            .select('processed')
            .eq('event_id', eventId)
            .maybeSingle();

          if (existingEvent?.processed) {
            return { processed: false, event: eventType, reason: 'Duplicate event already processed.' };
          }
          return { processed: false, event: eventType, reason: 'Event is already being processed.' };
        }
        // Only ignore if table itself does not exist (PGRST205)
        if (eventInsertErr.code !== 'PGRST205') {
          console.error('[Razorpay Webhook] Event log insert error:', eventInsertErr.message);
        }
      }
    } catch (e: any) {
      console.warn('[Razorpay Webhook] Event dedupe table unavailable:', e?.message);
    }

    const nowIso = new Date().toISOString();

    // 4. Handle Event Types
    if (eventType === 'payment.captured') {
      const payment = eventPayload.payload?.payment?.entity;
      if (payment) {
        if (payment.status && payment.status !== 'captured') {
          return { processed: false, event: eventType, reason: `Ignored non-captured status: ${payment.status}` };
        }

        const razorpayOrderId = payment.order_id;
        const razorpayPaymentId = payment.id;
        const amountPaise = Number(payment.amount);
        const currency = String(payment.currency || 'INR').toUpperCase();

        // Find internal order
        const { data: order } = await supabase
          .from('payment_orders')
          .select('*')
          .eq('razorpay_order_id', razorpayOrderId)
          .maybeSingle();

        if (!order) {
          throw new Error(`Order not found for razorpay_order_id: ${razorpayOrderId}`);
        }

        // Strict server-side binding: amount and currency MUST match original order
        const expectedAmount = Number(order.amount_paise);
        const expectedCurrency = String(order.currency || 'INR').toUpperCase();
        if (!Number.isFinite(amountPaise) || amountPaise !== expectedAmount) {
          throw new Error(`Webhook amount mismatch: expected ${expectedAmount}, got ${amountPaise}`);
        }
        if (currency !== expectedCurrency) {
          throw new Error(`Webhook currency mismatch: expected ${expectedCurrency}, got ${currency}`);
        }

        // Idempotent transaction recording
        const { data: existingTrans } = await supabase
          .from('payment_transactions')
          .select('id, order_id, student_id, status')
          .eq('razorpay_payment_id', razorpayPaymentId)
          .maybeSingle();

        if (existingTrans && existingTrans.order_id !== order.id) {
          throw new Error('Webhook payment ID is bound to a different order.');
        }

        let transId = existingTrans?.id;
        if (!existingTrans) {
          const { data: newTrans, error: transInsertErr } = await supabase
            .from('payment_transactions')
            .insert({
              order_id: order.id,
              razorpay_payment_id: razorpayPaymentId,
              razorpay_order_id: razorpayOrderId,
              student_id: order.student_id,
              amount_paise: amountPaise,
              currency,
              status: 'captured',
              method: payment.method || 'online',
              verified_at: nowIso,
              verification_source: 'webhook',
              raw_response: payment,
            })
            .select('id')
            .single();

          if (transInsertErr) {
            if (transInsertErr.code === '23505') {
              const { data: raceTrans } = await supabase
                .from('payment_transactions')
                .select('id, order_id')
                .eq('razorpay_payment_id', razorpayPaymentId)
                .maybeSingle();
              if (!raceTrans || raceTrans.order_id !== order.id) {
                throw new Error('Concurrent webhook payment ID conflict.');
              }
              transId = raceTrans.id;
            } else {
              throw new Error(`Failed to record webhook payment transaction: ${transInsertErr.message}`);
            }
          } else {
            transId = newTrans?.id;
          }
        }

        // Update order status
        await supabase
          .from('payment_orders')
          .update({ status: 'paid', updated_at: nowIso })
          .eq('id', order.id);

        // Grant entitlement using MonetizationService with validated dynamic duration (never force 28_days!)
        if (order.item_type === 'course' || order.metadata?.scope) {
          const scope: MonetizationScope = order.metadata?.scope || 'channel';
          const validatedDuration = canonicalizeDuration(order.metadata?.duration);

          await MonetizationService.grantEntitlement({
            studentId: order.student_id,
            channelId: order.item_id,
            scope,
            duration: validatedDuration as SubscriptionDuration,
            subjectName: order.metadata?.subject_name || order.subject_name,
            unitId: order.metadata?.unit_id || null,
            orderId: order.id,
            transactionId: transId,
            verifiedAt: new Date(nowIso),
          });
        }

        // Record in payments table (idempotent)
        if (transId) {
          try {
            await supabase.from('payments').insert({
              id: transId,
              student_id: order.student_id,
              channel_id: order.item_id,
              razorpay_order_id: razorpayOrderId,
              razorpay_payment_id: razorpayPaymentId,
              amount: amountPaise,
              currency,
              status: 'captured',
              created_at: nowIso,
            });
          } catch {
            // Optional mirror
          }
        }

        // Allocate teacher earnings
        const teacherId = order.metadata?.teacher_id;
        if (teacherId && transId) {
          await this.allocateTeacherEarnings({
            teacherId,
            orderId: order.id,
            transactionId: transId,
            grossAmountPaise: amountPaise,
          });
        }
      }
    } else if (eventType === 'payment.failed') {
      const payment = eventPayload.payload?.payment?.entity;
      if (payment) {
        const razorpayOrderId = payment.order_id;
        const razorpayPaymentId = payment.id;

        const { data: order } = await supabase
          .from('payment_orders')
          .select('*')
          .eq('razorpay_order_id', razorpayOrderId)
          .maybeSingle();

        if (order) {
          const { error: failInsertErr } = await supabase.from('payment_transactions').insert({
            order_id: order.id,
            razorpay_payment_id: razorpayPaymentId,
            razorpay_order_id: razorpayOrderId,
            student_id: order.student_id,
            amount_paise: payment.amount,
            currency: payment.currency || 'INR',
            status: 'failed',
            error_code: payment.error_code,
            error_description: payment.error_description,
            verification_source: 'webhook',
          });
          if (failInsertErr && failInsertErr.code !== '23505') {
            console.warn('[Razorpay Webhook] Failed recording payment.failed transaction:', failInsertErr.message);
          }

          // Never overwrite an already 'paid' order with 'failed' (delayed webhook protection)
          await supabase
            .from('payment_orders')
            .update({ status: 'failed', updated_at: nowIso })
            .eq('id', order.id)
            .neq('status', 'paid');
        }
      }
    } else if (eventType === 'refund.processed') {
      const refund = eventPayload.payload?.refund?.entity;
      if (refund) {
        const paymentId = refund.payment_id;
        const refundAmount = Number(refund.amount || 0);

        const { data: trans } = await supabase
          .from('payment_transactions')
          .select('id, order_id, amount_paise, status')
          .eq('razorpay_payment_id', paymentId)
          .maybeSingle();

        if (trans && refundAmount > 0) {
          // Check refund deduplication and cumulative cap
          const { data: existingRefunds } = await supabase
            .from('refund_records')
            .select('id, razorpay_refund_id, amount_paise, status')
            .eq('transaction_id', trans.id);

          const alreadyRecorded = (existingRefunds || []).some(
            (r) => r.razorpay_refund_id === refund.id
          );

          if (!alreadyRecorded) {
            const refundedSoFar = (existingRefunds || [])
              .filter((r) => r.status === 'processed' || r.status === 'pending')
              .reduce((acc, r) => acc + Number(r.amount_paise || 0), 0);

            const capturedAmount = Number(trans.amount_paise || 0);
            if (refundedSoFar + refundAmount > capturedAmount) {
              throw new Error(
                `Refund amount exceeds captured transaction amount (${refundedSoFar + refundAmount} > ${capturedAmount}).`
              );
            }

            const { error: refErr } = await supabase.from('refund_records').insert({
              transaction_id: trans.id,
              order_id: trans.order_id,
              razorpay_refund_id: refund.id,
              amount_paise: refundAmount,
              currency: refund.currency || 'INR',
              status: 'processed',
              reason: refund.notes?.reason || 'Customer refund',
            });

            if (refErr && refErr.code !== '23505') {
              throw new Error(`Failed to record refund: ${refErr.message}`);
            }

            const totalRefunded = refundedSoFar + refundAmount;
            if (totalRefunded >= capturedAmount) {
              await supabase
                .from('payment_transactions')
                .update({ status: 'refunded', updated_at: nowIso })
                .eq('id', trans.id);

              await supabase
                .from('teacher_earnings')
                .update({ status: 'refunded', updated_at: nowIso })
                .eq('transaction_id', trans.id);

              // Revoke entitlements & subscriptions granted by this refunded order
              await supabase
                .from('content_entitlements')
                .update({ status: 'revoked', updated_at: nowIso })
                .eq('order_id', trans.order_id);

              await supabase
                .from('channel_subscriptions')
                .update({ status: 'expired', updated_at: nowIso })
                .eq('order_id', trans.order_id);
            }
          }
        }
      }
    }

    // Mark event processed
    try {
      await supabase
        .from('payment_webhook_events')
        .update({ processed: true })
        .eq('event_id', eventId);
    } catch {
      // Ignore if table not present
    }

    return { processed: true, event: eventType };
  },

  /**
   * Helper: Grant course entitlement in channel_subscriptions idempotently.
   */
  async grantCourseEntitlement(params: {
    studentId: string;
    channelId: string;
    packageType: SubscriptionPackageType;
    classId?: string | null;
    subjectName?: string | null;
    duration?: SubscriptionDuration;
    orderId?: string | null;
    transactionId?: string | null;
  }): Promise<void> {
    const duration = validateSubscriptionDuration(params.duration);
    const scope: MonetizationScope = params.packageType === 'entire_channel' ? 'channel' : 'subject';
    await MonetizationService.grantEntitlement({
      studentId: params.studentId,
      channelId: params.channelId,
      scope,
      duration: duration as SubscriptionDuration,
      subjectName: params.subjectName || null,
      orderId: params.orderId || null,
      transactionId: params.transactionId || null,
    });
  },

  async allocateTeacherEarnings(params: {
    teacherId: string;
    orderId: string;
    transactionId: string;
    grossAmountPaise: number;
    commissionRatePercent?: number;
  }): Promise<void> {
    const supabase = getAdminClient();

    const rate = params.commissionRatePercent ?? 20.0; // 20% platform fee
    // Section 10: Platform fee = 20% of payment amount, Teacher earnings = 80% of payment amount
    // Rule: Student Payment = Teacher Base + 20% Platform Fee
    // Teacher Earnings = Student Payment / 1.20
    // Platform Fee = Student Payment - Teacher Earnings
    const { teacherSharePaise, platformCommissionPaise } = decomposeStudentPayment(params.grossAmountPaise);

    try {
      // Idempotency: verify not already allocated
      const { data: existing } = await supabase
        .from('teacher_earnings')
        .select('id')
        .eq('transaction_id', params.transactionId)
        .maybeSingle();

      if (!existing) {
        await supabase.from('teacher_earnings').insert({
          teacher_id: params.teacherId,
          transaction_id: params.transactionId,
          order_id: params.orderId,
          gross_amount_paise: params.grossAmountPaise,
          platform_commission_paise: platformCommissionPaise,
          teacher_share_paise: teacherSharePaise,
          commission_rate_percent: rate,
          status: 'cleared',
        });
      }
    } catch (e) {
      console.warn('[PaymentService] Warning allocating teacher earnings:', e);
    }
  },

  /**
   * Fetch payment and purchase history for a student.
   */
  async getStudentPaymentHistory(studentId: string): Promise<StudentPaymentHistoryItem[]> {
    const supabase = getAdminClient();

    try {
      const { data: orders, error } = await supabase
        .from('payment_orders')
        .select(`
          id, razorpay_order_id, item_type, item_id, package_type, amount_paise, currency, status, metadata, created_at,
          payment_transactions(razorpay_payment_id, status, method, verified_at)
        `)
        .eq('student_id', studentId)
        .order('created_at', { ascending: false });

      if (error || !orders) return [];

      // Collect channel names
      const channelIds = Array.from(
        new Set(orders.filter((o) => o.item_type === 'course').map((o) => o.item_id))
      );
      const channelMap: Record<string, string> = {};

      if (channelIds.length > 0) {
        const { data: channels } = await supabase
          .from('channels')
          .select('id, name')
          .in('id', channelIds);

        (channels || []).forEach((c) => {
          channelMap[c.id] = c.name;
        });
      }

      return orders.map((o: any) => {
        const transList = Array.isArray(o.payment_transactions)
          ? o.payment_transactions
          : o.payment_transactions
          ? [o.payment_transactions]
          : [];
        const trans =
          transList.find((t: any) => t?.status === 'captured') ||
          transList.find((t: any) => t?.status === 'refunded') ||
          transList[0] ||
          null;

        return {
          id: o.id,
          orderId: o.razorpay_order_id || o.id,
          razorpayPaymentId: trans?.razorpay_payment_id || null,
          itemType: o.item_type,
          itemId: o.item_id,
          itemTitle: channelMap[o.item_id] || (o.item_type === 'course' ? 'Enrolled Course' : 'Examination Fee'),
          packageType: o.package_type,
          amountPaise: Number(o.amount_paise),
          currency: o.currency || 'INR',
          status: o.status,
          method: trans?.method || null,
          paidAt: trans?.verified_at || o.created_at,
          duration: o.metadata?.duration || null,
          planTitle: o.metadata?.item_title || o.metadata?.plan_name || null,
        };
      });
    } catch {
      return [];
    }
  },

  /**
   * Fetch single student-owned order details for downloadable PDF invoice generation.
   * Enforces strict student ownership on order and related entitlement lookup.
   */
  async getStudentInvoiceDetails(params: {
    studentId: string;
    orderId: string;
    studentName: string;
    studentEmail: string;
  }) {
    const supabase = getAdminClient();
    const { studentId, orderId, studentName, studentEmail } = params;
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orderId);

    let query = supabase
      .from('payment_orders')
      .select(`
        id, student_id, razorpay_order_id, item_type, item_id, package_type, subject_name, amount_paise, currency, status, metadata, created_at,
        payment_transactions(razorpay_payment_id, status, method, verified_at)
      `)
      .eq('student_id', studentId);

    if (isUuid) {
      query = query.or(`id.eq.${orderId},razorpay_order_id.eq.${orderId}`);
    } else {
      query = query.eq('razorpay_order_id', orderId);
    }

    const { data: order, error } = await query.maybeSingle();
    if (error || !order || order.student_id !== studentId) {
      return null;
    }

    const transList = Array.isArray((order as any).payment_transactions)
      ? (order as any).payment_transactions
      : (order as any).payment_transactions
      ? [(order as any).payment_transactions]
      : [];
    const trans =
      transList.find((t: any) => t?.status === 'captured') ||
      transList.find((t: any) => t?.status === 'refunded') ||
      transList[0] ||
      null;

    let channelName = order.item_type === 'course' ? 'Channel Access' : 'Examination Fee';
    let educatorName: string | null = null;
    if (order.item_id) {
      const { data: ch } = await supabase
        .from('channels')
        .select('id, name, teacher_id')
        .eq('id', order.item_id)
        .maybeSingle();
      if (ch) {
        channelName = ch.name || channelName;
        if (ch.teacher_id) {
          const { data: teacherProf } = await supabase
            .from('profiles')
            .select('name')
            .eq('id', ch.teacher_id)
            .maybeSingle();
          educatorName = teacherProf?.name || null;
        }
      }
    }

    let validFrom: string | null = (order.metadata as any)?.starts_at || null;
    let validUntil: string | null = (order.metadata as any)?.expires_at || null;

    if (!validUntil && order.item_type === 'course') {
      const { data: ent } = await supabase
        .from('content_entitlements')
        .select('starts_at, expires_at')
        .eq('student_id', studentId)
        .eq('order_id', order.id)
        .maybeSingle();
      if (ent) {
        validFrom = ent.starts_at || validFrom;
        validUntil = ent.expires_at || validUntil;
      } else {
        const { data: sub } = await supabase
          .from('channel_subscriptions')
          .select('starts_at, expires_at')
          .eq('student_id', studentId)
          .eq('order_id', order.id)
          .maybeSingle();
        if (sub) {
          validFrom = sub.starts_at || validFrom;
          validUntil = sub.expires_at || validUntil;
        }
      }
    }

    const rawDuration = (order.metadata as any)?.duration || '';
    const durationLabel = formatDurationLabel(rawDuration);

    const rawPackage = order.package_type || (order.metadata as any)?.scope || 'entire_channel';
    const packageLabel = String(rawPackage)
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());

    const subjectName = order.subject_name || (order.metadata as any)?.subject_name || null;
    const unitTitle = (order.metadata as any)?.unit_title || null;
    const scopeDetail = unitTitle
      ? `Chapter: ${unitTitle}${subjectName ? ` (${subjectName})` : ''}`
      : subjectName
      ? `Subject: ${subjectName}`
      : 'Full Channel Syllabus';

    const shortRef = String(order.razorpay_order_id || order.id)
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(-8)
      .toUpperCase();
    const dateStamp = new Date(order.created_at).toISOString().slice(0, 10).replace(/-/g, '');
    const invoiceNumber = `INV-${dateStamp}-${shortRef || 'EDUTECH'}`;

    return {
      invoiceNumber,
      orderId: order.id,
      razorpayOrderId: order.razorpay_order_id || order.id,
      razorpayPaymentId: trans?.razorpay_payment_id || null,
      studentName,
      studentEmail,
      studentId,
      channelName,
      educatorName,
      itemType: (order.item_type as 'course' | 'exam') || 'course',
      itemId: order.item_id,
      packageLabel,
      scopeDetail,
      durationLabel,
      amountPaise: Number(order.amount_paise) || 0,
      currency: order.currency || 'INR',
      status: trans?.status === 'captured' ? 'paid' : order.status,
      paymentMethod: trans?.method || ((order.metadata as any)?.is_free ? 'Free Enrollment' : 'Razorpay Online'),
      paidAt: trans?.verified_at || order.created_at,
      validFrom,
      validUntil,
    };
  },

  /**
   * Fetch real database-backed payment analytics for Super Admin Dashboard.
   */
  async getAdminPaymentAnalytics(): Promise<AdminPaymentAnalytics> {
    const supabase = getAdminClient();

    let totalCapturedRevenuePaise = 0;
    let successfulPaymentsCount = 0;
    let failedPaymentsCount = 0;
    let pendingOrdersCount = 0;
    let refundsTotalPaise = 0;
    let platformCommissionPaise = 0;
    let teacherEarningsPaise = 0;

    const dailyMap: Record<string, { amountPaise: number; count: number }> = {};
    const courseMap: Record<string, { count: number; totalPaise: number }> = {};
    let recentTransactions: any[] = [];

    try {
      // 1. Transactions summary
      const { data: transactions } = await supabase
        .from('payment_transactions')
        .select('*')
        .order('created_at', { ascending: false });

      if (transactions) {
        transactions.forEach((t) => {
          if (t.status === 'captured') {
            totalCapturedRevenuePaise += Number(t.amount_paise);
            successfulPaymentsCount++;

            const dateStr = t.created_at.slice(0, 10);
            if (!dailyMap[dateStr]) {
              dailyMap[dateStr] = { amountPaise: 0, count: 0 };
            }
            dailyMap[dateStr].amountPaise += Number(t.amount_paise);
            dailyMap[dateStr].count++;
          } else if (t.status === 'failed') {
            failedPaymentsCount++;
          } else if (t.status === 'refunded') {
            refundsTotalPaise += Number(t.amount_paise);
          }
        });

        // 2. Resolve user names for recent transactions
        const studentIds = Array.from(new Set(transactions.slice(0, 15).map((t) => t.student_id)));
        const profileMap: Record<string, { name: string; email: string }> = {};

        if (studentIds.length > 0) {
          const { data: profiles } = await supabase
            .from('profiles')
            .select('id, name, email')
            .in('id', studentIds);

          (profiles || []).forEach((p) => {
            profileMap[p.id] = { name: p.name || 'Student', email: p.email || '' };
          });
        }

        recentTransactions = transactions.slice(0, 15).map((t) => ({
          ...t,
          student_name: profileMap[t.student_id]?.name || 'Student User',
          student_email: profileMap[t.student_id]?.email || '',
        }));
      }

      // 3. Pending orders
      const { count: pendingCount } = await supabase
        .from('payment_orders')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'created');

      pendingOrdersCount = pendingCount || 0;

      // 4. Teacher earnings breakdown
      const { data: earnings } = await supabase
        .from('teacher_earnings')
        .select('platform_commission_paise, teacher_share_paise, status');

      if (earnings) {
        earnings.forEach((e) => {
          if (e.status === 'cleared') {
            platformCommissionPaise += Number(e.platform_commission_paise);
            teacherEarningsPaise += Number(e.teacher_share_paise);
          }
        });
      }

      // 5. Course-wise sales
      const { data: paidOrders } = await supabase
        .from('payment_orders')
        .select('item_id, item_type, amount_paise')
        .eq('status', 'paid')
        .eq('item_type', 'course');

      if (paidOrders) {
        paidOrders.forEach((o) => {
          if (!courseMap[o.item_id]) {
            courseMap[o.item_id] = { count: 0, totalPaise: 0 };
          }
          courseMap[o.item_id].count++;
          courseMap[o.item_id].totalPaise += Number(o.amount_paise);
        });
      }
    } catch (e) {
      console.warn('[PaymentService] Analytics query warning:', e);
    }

    const courseSales = Object.entries(courseMap).map(([courseId, data]) => ({
      courseId,
      title: 'Enrolled Course',
      count: data.count,
      totalPaise: data.totalPaise,
    }));

    const dailyRevenue = Object.entries(dailyMap)
      .map(([date, data]) => ({ date, amountPaise: data.amountPaise, count: data.count }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return {
      totalCapturedRevenuePaise,
      successfulPaymentsCount,
      failedPaymentsCount,
      pendingOrdersCount,
      refundsTotalPaise,
      platformCommissionPaise,
      teacherEarningsPaise,
      dailyRevenue,
      courseSales,
      recentTransactions,
    };
  },

  /**
   * Fetch teacher earnings summary.
   */
  async getTeacherEarningsSummary(teacherId: string): Promise<{
    grossCollectionsPaise: number;
    platformCommissionPaise: number;
    clearedEarningsPaise: number;
    pendingEarningsPaise: number;
    paidOutEarningsPaise: number;
    earningsList: TeacherEarningsItem[];
  }> {
    const supabase = getAdminClient();

    try {
      const { data: earnings } = await supabase
        .from('teacher_earnings')
        .select('*')
        .eq('teacher_id', teacherId)
        .order('created_at', { ascending: false });

      if (!earnings) {
        return {
          grossCollectionsPaise: 0,
          platformCommissionPaise: 0,
          clearedEarningsPaise: 0,
          pendingEarningsPaise: 0,
          paidOutEarningsPaise: 0,
          earningsList: [],
        };
      }

      let gross = 0;
      let commission = 0;
      let cleared = 0;
      let pending = 0;
      let paidOut = 0;

      earnings.forEach((e) => {
        gross += Number(e.gross_amount_paise);
        commission += Number(e.platform_commission_paise);
        if (e.status === 'cleared') cleared += Number(e.teacher_share_paise);
        else if (e.status === 'pending') pending += Number(e.teacher_share_paise);
        else if (e.status === 'paid_out') paidOut += Number(e.teacher_share_paise);
      });

      return {
        grossCollectionsPaise: gross,
        platformCommissionPaise: commission,
        clearedEarningsPaise: cleared,
        pendingEarningsPaise: pending,
        paidOutEarningsPaise: paidOut,
        earningsList: earnings as TeacherEarningsItem[],
      };
    } catch {
      return {
        grossCollectionsPaise: 0,
        platformCommissionPaise: 0,
        clearedEarningsPaise: 0,
        pendingEarningsPaise: 0,
        paidOutEarningsPaise: 0,
        earningsList: [],
      };
    }
  },
};
