/**
 * Turns a database error from Supabase into a message an administrator can
 * act on. The server is the source of truth; this only explains its answer.
 */
const CONSTRAINT_MESSAGES: Record<string, string> = {
  schools_udise_format: 'UDISE code must be exactly 11 digits.',
  schools_pin_format: 'PIN code must be 6 digits and cannot start with 0.',
  schools_latitude_range: 'Latitude must be between -90 and 90.',
  schools_longitude_range: 'Longitude must be between -180 and 180.',
  schools_location_pair: 'Enter both latitude and longitude, or neither.',
  schools_radius_range: 'The check-in area must be between 10 and 2000 metres.',
  schools_phone_format: 'Phone number can contain only digits, spaces, dashes and a leading +.',
  schools_email_format: 'Enter a valid email address.',
  schools_district_code_unique: 'Another school in this district already uses that code.',
  units_school_code_unique: 'Another unit in this school already uses that code.',
  districts_organisation_code_unique: 'Another district already uses that code.',
  units_wing_valid: 'Choose Scouts or Guides.',
};

export function friendlyDbError(
  error: { code?: string; message?: string } | null | undefined,
  fallback: string,
): string {
  if (!error) return fallback;
  const message = error.message ?? '';
  for (const [constraint, text] of Object.entries(CONSTRAINT_MESSAGES)) {
    if (message.includes(constraint)) return text;
  }
  switch (error.code) {
    case '42501':
      return 'You do not have permission to do this.';
    case '23505':
      return 'That code is already in use.';
    case '22P02':
    case '22007':
    case '22008':
      return 'A number or date is not in a valid format.';
    case '22023':
      return message || fallback;
    default:
      return fallback;
  }
}
