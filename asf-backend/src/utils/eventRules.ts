interface RegistrationWindow {
  isActive?: boolean | null | undefined;
  registrationStart?: Date | null | undefined;
  registrationEnd?: Date | null | undefined;
  // Step 10: invite / on-the-spot events and soft-deleted events never take website registrations.
  registrationMode?: string | null | undefined;
  deletedAt?: Date | null | undefined;
  kind?: string | null | undefined;
}

interface EventAudience {
  applicabilityTags?: string[] | null | undefined;
  categories?: { classes?: string[] | null | undefined }[] | null | undefined;
}

interface StudentProfile {
  studentClass: string;
  applicabilityTags?: string[] | null | undefined;
}

/** True when the event can be registered for on the website at all (mode web, not deleted, not a group). */
export const takesWebRegistration = (subSegment: RegistrationWindow): boolean =>
  (subSegment.registrationMode ?? "web") === "web" &&
  !subSegment.deletedAt &&
  (subSegment.kind ?? "event") !== "group";

export const isRegistrationOpen = (subSegment: RegistrationWindow): boolean => {
  const now = new Date();

  return (
    takesWebRegistration(subSegment) &&
    subSegment.isActive === true &&
    (!subSegment.registrationStart || now >= subSegment.registrationStart) &&
    (!subSegment.registrationEnd || now <= subSegment.registrationEnd)
  );
};

/**
 * Step 10: the classes that may register. applicabilityTags win; when they are empty the union of the
 * category class lists is used; when both are empty there is no class limit (empty array returned).
 */
export const eligibleClasses = (subSegment: EventAudience): string[] => {
  const tags = (subSegment.applicabilityTags ?? []).filter(Boolean);

  if (tags.length > 0) {
    return tags;
  }

  const fromCategories = new Set<string>();

  for (const category of subSegment.categories ?? []) {
    for (const cls of category?.classes ?? []) {
      if (cls) fromCategories.add(cls);
    }
  }

  return [...fromCategories];
};

export const isEligible = (
  subSegment: EventAudience,
  user: StudentProfile
): boolean => {
  const tags = eligibleClasses(subSegment);

  if (tags.length === 0) {
    return true;
  }

  return (
    tags.includes(user.studentClass) ||
    (user.applicabilityTags ?? []).some((tag) => tags.includes(tag))
  );
};
