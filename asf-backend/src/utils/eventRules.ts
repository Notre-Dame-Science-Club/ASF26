interface RegistrationWindow {
  isActive?: boolean | null | undefined;
  registrationStart?: Date | null | undefined;
  registrationEnd?: Date | null | undefined;
}

interface EventAudience {
  applicabilityTags?: string[] | null | undefined;
}

interface StudentProfile {
  studentClass: string;
  applicabilityTags?: string[] | null | undefined;
}

export const isRegistrationOpen = (subSegment: RegistrationWindow): boolean => {
  const now = new Date();

  return (
    subSegment.isActive === true &&
    (!subSegment.registrationStart || now >= subSegment.registrationStart) &&
    (!subSegment.registrationEnd || now <= subSegment.registrationEnd)
  );
};

export const isEligible = (
  subSegment: EventAudience,
  user: StudentProfile
): boolean => {
  const tags = subSegment.applicabilityTags ?? [];

  if (tags.length === 0) {
    return true;
  }

  return (
    tags.includes(user.studentClass) ||
    (user.applicabilityTags ?? []).some((tag) => tags.includes(tag))
  );
};
