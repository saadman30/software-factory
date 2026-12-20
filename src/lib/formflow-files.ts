/** Known FormFlow files the factory may name in a living spec or a requirement. */
export const FORMFLOW_FILES = [
  "includes/Forms.php",
  "includes/class-formflow-plugin.php",
  "includes/admin/class-ff-settings.php",
  "includes/admin/class-ff-settings-license.php",
  "includes/licensing/class-ff-license.php",
  "includes/emails/class-ff-email-form-confirmed.php",
  "includes/emails/class-ff-email-admin-notify.php",
  "includes/entries/class-ff-entry-lookup.php",
  "includes/ajax/class-ff-entry-search.php",
  "includes/rest/class-ff-rest-submit.php",
  "includes/security/class-ff-rate-limit.php",
  "includes/fields/class-ff-field-upload.php",
  "includes/shortcodes/class-ff-form-picker.php",
  "templates/admin/forms-list.php",
  "templates/admin/entries-row.php",
  "templates/form/embed.php",
  "templates/form/footer.php",
  "templates/form/progress.php",
  "templates/emails/form-confirmed.php",
  "templates/emails/plain/form-confirmed.php",
  "assets/js/form-embed.js",
  "assets/js/form-multistep.js",
  "assets/js/entries.js",
  "assets/js/admin-settings.js",
  "assets/css/admin-entries.css",
  "tests/phpunit/Email/FormConfirmedTest.php",
  "tests/phpunit/Admin/LicenseSettingsTest.php",
  "tests/phpunit/Rest/SubmitRateLimitTest.php",
  "tests/phpunit/Embed/FooterTimeZoneTest.php",
  "tests/phpunit/Entries/LookupTest.php",
  "tests/phpunit/Entries/TitleTruncateTest.php",
  "tests/phpunit/Entries/TableTest.php",
  "tests/phpunit/Forms/BuilderTest.php",
  "tests/phpunit/Forms/ClosedFormsTest.php",
  "tests/phpunit/Forms/UploadFieldTest.php",
  "tests/phpunit/Forms/MultiStepTest.php",
  "tests/phpunit/Embed/FormEmbedTest.php",
  "tests/phpunit/Embed/FormPickerTest.php",
  "tests/phpunit/Email/AdminNotifyTest.php",
  "tests/phpunit/Admin/SettingsTest.php",
  "readme.txt",
  "includes/mailflow/class-mf-templates.php",
] as const;

const FILE_SET = new Set<string>(FORMFLOW_FILES);

export function formflowFileExists(path: string): boolean {
  return FILE_SET.has(path);
}

export function missingFormflowFiles(paths: string[]): string[] {
  return paths.filter((path) => path.trim() && !formflowFileExists(path));
}

export function defaultTestFileForLevel(level: string): string {
  if (level === "security") return "tests/phpunit/Entries/LookupTest.php";
  if (level === "e2e") return "tests/phpunit/Embed/FormEmbedTest.php";
  return "tests/phpunit/Forms/BuilderTest.php";
}
