'use client';

import React from 'react';
import { AccountProfileModal } from '@/components/shared/AccountProfileModal';
import { Profile } from '@/types';

interface ParentProfileModalProps {
  isOpen: boolean;
  profile: Profile;
  onClose: () => void;
  onProfileUpdated: (updated: Profile) => void;
  onLogout: () => Promise<void> | void;
}

/**
 * Editable modal allowing parents to update their name, phone number,
 * and profile photo from the Parent Portal navbar Profile menu.
 */
export function ParentProfileModal(props: ParentProfileModalProps) {
  return (
    <AccountProfileModal
      {...props}
      roleTable="parents"
      subtitle="Update your parent profile photo and contact information"
      badgeLabel="Verified Guardian"
      photoHint="JPG, PNG, or WEBP shown on your parent account and navbar."
      roleFallback="Parent"
      eventName="parent-profile-updated"
      idPrefix="parent"
    />
  );
}
