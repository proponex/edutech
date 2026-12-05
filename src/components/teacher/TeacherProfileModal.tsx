'use client';

import React from 'react';
import { AccountProfileModal } from '@/components/shared/AccountProfileModal';
import { TeacherService } from '@/lib/teacher-service';
import { Profile } from '@/types';

interface TeacherProfileModalProps {
  isOpen: boolean;
  profile: Profile;
  onClose: () => void;
  onProfileUpdated: (updated: Profile) => void;
  onLogout: () => Promise<void> | void;
}

/**
 * Editable modal allowing teachers to update their display name, phone number,
 * and profile photo from any teacher portal page via the navbar Profile menu.
 */
export function TeacherProfileModal(props: TeacherProfileModalProps) {
  return (
    <AccountProfileModal
      {...props}
      roleTable="teachers"
      subtitle="Update your educator profile photo and contact information"
      badgeLabel="Verified Educator"
      photoHint="JPG, PNG, or WEBP shown across your educator channels and navbar."
      roleFallback="Teacher"
      eventName="teacher-profile-updated"
      idPrefix="teacher"
      onUploadAvatar={(userId, file) => TeacherService.uploadTeacherAvatar(userId, file)}
      onSaveProfile={(userId, updates) => TeacherService.updateTeacherProfile(userId, updates)}
    />
  );
}
