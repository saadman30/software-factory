import type {
  Incident,
  Metrics,
  Plugin,
  PromptConfig,
  Rule,
  Run,
  Spec,
} from "./types";

export const PLUGIN: Plugin = {
  id: "formflow",
  name: "FormFlow",
  description: "Conditional forms, multi-step surveys, and lead capture",
};

export const RULES: Rule[] = [
  {
    id: "rule-nonce-verify",
    name: "Require nonce verification on form handlers",
    category: "security",
    source: "incident",
    status: "active",
    version: "1.4",
    language: "php",
    body: `<?php
/**
 * Rule: Every admin_post / wp_ajax / form handler must call
 * check_admin_referer() or wp_verify_nonce() before mutating state.
 */
return function (array $ast, Context $ctx): array {
    $findings = [];
    foreach ($ast->handlers as $handler) {
        if (!$handler->calls(['check_admin_referer', 'wp_verify_nonce'])) {
            $findings[] = [
                'rule' => 'SEC.Nonce.Missing',
                'file' => $handler->file,
                'line' => $handler->line,
                'message' => 'Form handler mutates state without nonce verification.',
            ];
        }
    }
    return $findings;
};`,
    incidentsCaught: 3,
    incidentsTotal: 3,
    lastTriggered: "2026-03-12T14:22:00Z",
    versionHistory: [
      { version: "1.4", updatedAt: "2026-02-01T10:00:00Z", note: "Cover wp_ajax_nopriv handlers" },
      { version: "1.3", updatedAt: "2025-11-18T09:00:00Z", note: "Allow check_ajax_referer alias" },
      { version: "1.0", updatedAt: "2025-06-01T12:00:00Z", note: "Initial baseline" },
    ],
  },
  {
    id: "rule-escape-output",
    name: "Escape all echoed output",
    category: "security",
    source: "baseline",
    status: "active",
    version: "2.1",
    language: "php",
    body: `<?php
/**
 * WordPress.Security.EscapeOutput
 * Require esc_html / esc_attr / esc_url / wp_kses_post on echo/print.
 */
pattern: echo\\s+\\$[A-Za-z_][A-Za-z0-9_]*\\s*;
require_wrapper: [esc_html, esc_attr, esc_url, wp_kses_post, esc_js]`,
    incidentsCaught: 4,
    incidentsTotal: 4,
    lastTriggered: "2026-03-14T09:11:00Z",
    versionHistory: [
      { version: "2.1", updatedAt: "2026-01-20T11:00:00Z", note: "Allow wp_kses_post in email templates" },
      { version: "2.0", updatedAt: "2025-09-01T10:00:00Z", note: "Align with WPCS 3.x" },
    ],
  },
  {
    id: "rule-cap-check",
    name: "Require current_user_can before privileged actions",
    category: "security",
    source: "incident",
    status: "active",
    version: "1.2",
    language: "php",
    body: `<?php
// Every settings save / delete / export endpoint must check capability.
return assert_before_mutation(
    capability_call: 'current_user_can',
    allowed: ['manage_options', 'edit_posts']
);`,
    incidentsCaught: 2,
    incidentsTotal: 2,
    lastTriggered: "2026-03-10T16:40:00Z",
    versionHistory: [
      { version: "1.2", updatedAt: "2026-01-05T08:00:00Z", note: "Require manage_options for FormFlow admin actions" },
      { version: "1.0", updatedAt: "2025-07-12T08:00:00Z", note: "Initial" },
    ],
  },
  {
    id: "rule-wpdb-prepare",
    name: "Ban unprepared $wpdb queries",
    category: "security",
    source: "incident",
    status: "active",
    version: "1.5",
    language: "php",
    body: `<?php
/**
 * Disallow $wpdb->get_* / query / prepare-less string interpolation.
 */
forbid:
  - "$wpdb->get_results( \\"SELECT ... {$var}\\" )"
  - "$wpdb->query( \\"UPDATE ... $id\\" )"
require: "$wpdb->prepare( ... )"`,
    incidentsCaught: 2,
    incidentsTotal: 2,
    lastTriggered: "2026-03-08T11:05:00Z",
    versionHistory: [
      { version: "1.5", updatedAt: "2025-12-02T14:00:00Z", note: "Detect sprintf-built SQL" },
      { version: "1.0", updatedAt: "2025-05-20T10:00:00Z", note: "Initial" },
    ],
  },
  {
    id: "rule-direct-file-include",
    name: "No direct file access without ABSPATH guard",
    category: "security",
    source: "wordpress-org rejection",
    status: "active",
    version: "1.0",
    language: "php",
    body: `<?php
// Every PHP file in the plugin must begin with:
if ( ! defined( 'ABSPATH' ) ) {
    exit;
}`,
    incidentsCaught: 1,
    incidentsTotal: 1,
    lastTriggered: "2026-02-22T13:00:00Z",
    versionHistory: [
      { version: "1.0", updatedAt: "2025-08-01T09:00:00Z", note: "From wp.org rejection #4412" },
    ],
  },
  {
    id: "rule-late-escaping",
    name: "Plugin Check late escaping",
    category: "wordpress-org",
    source: "wordpress-org rejection",
    status: "active",
    version: "1.1",
    language: "yaml",
    body: `name: plugin-check-late-escaping
check: WordPress.Security.EscapeOutput.OutputNotEscaped
severity: error
notes: |
  Escape at the point of output, not earlier assignment.
  Prefer esc_html() inside the template, not before storing in $html.`,
    incidentsCaught: 2,
    incidentsTotal: 3,
    lastTriggered: "2026-03-11T10:30:00Z",
    versionHistory: [
      { version: "1.1", updatedAt: "2026-02-14T12:00:00Z", note: "Match Plugin Check 1.2 semantics" },
      { version: "1.0", updatedAt: "2025-10-01T12:00:00Z", note: "Initial from rejection" },
    ],
  },
  {
    id: "rule-no-eval",
    name: "Forbid eval and create_function",
    category: "security",
    source: "baseline",
    status: "active",
    version: "1.0",
    language: "regex",
    body: `(?i)\\beval\\s*\\(|\\bcreate_function\\s*\\(`,
    incidentsCaught: 0,
    incidentsTotal: 0,
    lastTriggered: null,
    versionHistory: [
      { version: "1.0", updatedAt: "2025-06-01T12:00:00Z", note: "Baseline security" },
    ],
  },
  {
    id: "rule-prefix-functions",
    name: "Prefix all global functions and classes",
    category: "coding-standard",
    source: "wordpress-org rejection",
    status: "active",
    version: "1.3",
    language: "yaml",
    body: `prefix_required: true
allowed_prefixes:
  - formflow_
  - ff_
  - PF_
namespace_ok: true`,
    incidentsCaught: 1,
    incidentsTotal: 1,
    lastTriggered: "2026-01-28T15:00:00Z",
    versionHistory: [
      { version: "1.3", updatedAt: "2025-11-01T10:00:00Z", note: "Allow PSR-4 namespaces" },
    ],
  },
  {
    id: "rule-textdomain",
    name: "Consistent text domain on i18n strings",
    category: "coding-standard",
    source: "baseline",
    status: "active",
    version: "1.0",
    language: "php",
    body: `<?php
// All __(), _e(), esc_html__() must use the plugin text domain.
assert_textdomain( matches_plugin_slug: true );`,
    incidentsCaught: 1,
    incidentsTotal: 1,
    lastTriggered: "2026-02-05T09:20:00Z",
    versionHistory: [
      { version: "1.0", updatedAt: "2025-06-01T12:00:00Z", note: "Baseline" },
    ],
  },
  {
    id: "rule-no-inline-styles-admin",
    name: "Prefer CSS files over inline styles in admin",
    category: "coding-standard",
    source: "team convention",
    status: "active",
    version: "1.0",
    language: "yaml",
    body: `forbid_inline_style_attr: true
exceptions:
  - dynamic_progress_width
severity: warning`,
    incidentsCaught: 0,
    incidentsTotal: 1,
    lastTriggered: null,
    versionHistory: [
      { version: "1.0", updatedAt: "2025-09-15T10:00:00Z", note: "Team convention" },
    ],
  },
  {
    id: "rule-settings-api",
    name: "Use Settings API for options pages",
    category: "architecture",
    source: "team convention",
    status: "active",
    version: "1.1",
    language: "yaml",
    body: `prefer:
  - register_setting
  - add_settings_section
  - add_settings_field
forbid_raw:
  - update_option without Settings API on admin pages`,
    incidentsCaught: 0,
    incidentsTotal: 1,
    lastTriggered: null,
    versionHistory: [
      { version: "1.1", updatedAt: "2026-01-10T11:00:00Z", note: "Clarify WC settings tab exception" },
    ],
  },
  {
    id: "rule-hook-priority",
    name: "Document non-default hook priorities",
    category: "architecture",
    source: "team convention",
    status: "draft",
    version: "0.2",
    language: "yaml",
    body: `require_comment_when_priority_not_10: true
severity: info`,
    incidentsCaught: 0,
    incidentsTotal: 0,
    lastTriggered: null,
    versionHistory: [
      { version: "0.2", updatedAt: "2026-03-01T10:00:00Z", note: "Draft for review" },
    ],
  },
  {
    id: "rule-autoload-options",
    name: "Avoid autoload for large options",
    category: "architecture",
    source: "incident",
    status: "active",
    version: "1.0",
    language: "php",
    body: `<?php
// update_option( $key, $value, false ) when serialized size > 100KB
assert_autoload_false_when_large( threshold_kb: 100 );`,
    incidentsCaught: 1,
    incidentsTotal: 1,
    lastTriggered: "2026-02-18T08:45:00Z",
    versionHistory: [
      { version: "1.0", updatedAt: "2025-12-20T09:00:00Z", note: "From production slowdown" },
    ],
  },
  {
    id: "rule-phpunit-ajax",
    name: "AJAX handlers require PHPUnit coverage",
    category: "testing",
    source: "team convention",
    status: "active",
    version: "1.2",
    language: "yaml",
    body: `when_file_matches: "**/ajax/*.php"
require_test_file: true
min_assertions: 2`,
    incidentsCaught: 0,
    incidentsTotal: 0,
    lastTriggered: "2026-03-14T09:11:00Z",
    versionHistory: [
      { version: "1.2", updatedAt: "2026-02-01T10:00:00Z", note: "Require nonce fail case" },
    ],
  },
  {
    id: "rule-email-template-test",
    name: "Email content changes need assertion on body",
    category: "testing",
    source: "incident",
    status: "active",
    version: "1.0",
    language: "yaml",
    body: `when_diff_touches: "**/emails/**"
require_test_assertion_contains:
  - timezone
  - entry_id`,
    incidentsCaught: 1,
    incidentsTotal: 1,
    lastTriggered: "2026-03-14T09:11:00Z",
    versionHistory: [
      { version: "1.0", updatedAt: "2026-01-15T10:00:00Z", note: "From timezone email incident" },
    ],
  },
  {
    id: "rule-readme-changelog",
    name: "PR must update readme.txt changelog",
    category: "wordpress-org",
    source: "baseline",
    status: "active",
    version: "1.0",
    language: "yaml",
    body: `require_files:
  - readme.txt
changelog_heading: "== Changelog =="
require_version_entry: true`,
    incidentsCaught: 0,
    incidentsTotal: 0,
    lastTriggered: null,
    versionHistory: [
      { version: "1.0", updatedAt: "2025-06-01T12:00:00Z", note: "Baseline release checklist" },
    ],
  },
  {
    id: "rule-no-remote-code",
    name: "No remote code execution patterns",
    category: "security",
    source: "incident",
    status: "active",
    version: "1.0",
    language: "regex",
    body: `(?i)(file_get_contents\\s*\\(\\s*['"]https?://|include\\s*\\(\\s*\\$_(GET|POST|REQUEST))`,
    incidentsCaught: 1,
    incidentsTotal: 1,
    lastTriggered: "2025-11-02T17:00:00Z",
    versionHistory: [
      { version: "1.0", updatedAt: "2025-11-03T09:00:00Z", note: "From Patchstack report" },
    ],
  },
  {
    id: "rule-sanitize-input",
    name: "Sanitize $_GET/$_POST before use",
    category: "security",
    source: "baseline",
    status: "active",
    version: "1.3",
    language: "php",
    body: `<?php
/**
 * Direct use of $_GET / $_POST / $_REQUEST must pass through
 * sanitize_text_field, absint, or similar.
 */
forbid_raw_superglobal_use: true`,
    incidentsCaught: 1,
    incidentsTotal: 2,
    lastTriggered: "2026-03-09T12:00:00Z",
    versionHistory: [
      { version: "1.3", updatedAt: "2026-01-22T10:00:00Z", note: "Allow wp_unslash + sanitize combo" },
    ],
  },
];

export const INCIDENTS: Incident[] = [
  {
    id: "inc-001",
    title: "Missing nonce on entry delete endpoint allowed CSRF delete",
    source: "external security report",
    category: "security",
    date: "2025-07-14",
    caughtByRuleIds: ["rule-nonce-verify"],
    description: "Authenticated editors could delete form entries via a forged request.",
  },
  {
    id: "inc-002",
    title: "Unescaped submitter name in confirmation email HTML",
    source: "external security report",
    category: "security",
    date: "2025-08-02",
    caughtByRuleIds: ["rule-escape-output"],
    description: "Stored XSS via form field value rendered in admin email preview.",
  },
  {
    id: "inc-003",
    title: "wp.org rejection: missing ABSPATH guards in includes",
    source: "wp.org rejection",
    category: "security",
    date: "2025-08-20",
    caughtByRuleIds: ["rule-direct-file-include"],
    description: "Plugin Check failed on direct file access for three include files.",
  },
  {
    id: "inc-004",
    title: "Settings save without capability check",
    source: "external security report",
    category: "security",
    date: "2025-09-11",
    caughtByRuleIds: ["rule-cap-check"],
    description: "Subscriber role could update FormFlow notification settings.",
  },
  {
    id: "inc-005",
    title: "Unprepared $wpdb query in FormFlow entry search",
    source: "production bug",
    category: "security",
    date: "2025-10-03",
    caughtByRuleIds: ["rule-wpdb-prepare"],
    description: "Submitter email filter concatenated into SQL; failed under quote characters.",
  },
  {
    id: "inc-006",
    title: "wp.org rejection: late escaping in admin notices",
    source: "wp.org rejection",
    category: "wordpress-org",
    date: "2025-10-18",
    caughtByRuleIds: ["rule-late-escaping"],
    description: "Plugin Check OutputNotEscaped on license status banner.",
  },
  {
    id: "inc-007",
    title: "Global helper collide with another plugin",
    source: "wp.org rejection",
    category: "coding-standard",
    date: "2025-11-01",
    caughtByRuleIds: ["rule-prefix-functions"],
    description: "Function get_entry() conflicted with a CRM plugin.",
  },
  {
    id: "inc-008",
    title: "Remote include in legacy license checker",
    source: "external security report",
    category: "security",
    date: "2025-11-02",
    caughtByRuleIds: ["rule-no-remote-code"],
    description: "file_get_contents to license server evaluated as PHP in edge case.",
  },
  {
    id: "inc-009",
    title: "Autoloaded 2MB entries cache caused TTFB spike",
    source: "production bug",
    category: "architecture",
    date: "2025-12-18",
    caughtByRuleIds: ["rule-autoload-options"],
    description: "FormFlow stored a full entries export cache with autoload=yes.",
  },
  {
    id: "inc-010",
    title: "Wrong text domain broke translations on settings page",
    source: "production bug",
    category: "coding-standard",
    date: "2026-01-09",
    caughtByRuleIds: ["rule-textdomain"],
    description: "Used 'default' domain on newly added license strings.",
  },
  {
    id: "inc-011",
    title: "Timezone missing from form confirmation email — support ticket storm",
    source: "production bug",
    category: "testing",
    date: "2026-01-14",
    caughtByRuleIds: ["rule-email-template-test"],
    description: "Submitters in the EU saw times without a time zone; no test covered body content.",
  },
  {
    id: "inc-012",
    title: "Blank admin screen when license key empty — uncaught notice",
    source: "production bug",
    category: "architecture",
    date: "2026-02-01",
    caughtByRuleIds: [],
    description:
      "Empty license key triggered PHP notice that became TypeError after PHP 8.2; no rule covered defensive isset on option shape.",
  },
];

const EMAIL_DIFF_ORIGINAL = `<?php
/**
 * Form confirmation email template.
 *
 * @package FormFlow
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

$entry = $args['entry'];
?>
<p><?php echo esc_html__( 'Your form submission is confirmed.', 'formflow' ); ?></p>
<p>
	<strong><?php esc_html_e( 'Date', 'formflow' ); ?>:</strong>
	<?php echo esc_html( $entry->get_date() ); ?>
</p>
<p>
	<strong><?php esc_html_e( 'Time', 'formflow' ); ?>:</strong>
	<?php echo esc_html( $entry->get_time() ); ?>
</p>
`;

const EMAIL_DIFF_MODIFIED = `<?php
/**
 * Form confirmation email template.
 *
 * @package FormFlow
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

$entry    = $args['entry'];
$timezone = $entry->get_timezone() ?: wp_timezone_string();
?>
<p><?php echo esc_html__( 'Your form submission is confirmed.', 'formflow' ); ?></p>
<p>
	<strong><?php esc_html_e( 'Date', 'formflow' ); ?>:</strong>
	<?php echo esc_html( $entry->get_date() ); ?>
</p>
<p>
	<strong><?php esc_html_e( 'Time', 'formflow' ); ?>:</strong>
	<?php echo esc_html( $entry->get_time() ); ?>
</p>
<p>
	<strong><?php esc_html_e( 'Time zone', 'formflow' ); ?>:</strong>
	<?php echo esc_html( $timezone ); ?>
</p>
`;

const EMAIL_TEST_ORIGINAL = `<?php
/**
 * Tests for form confirmation email.
 *
 * @package FormFlow
 */

class Test_Form_Confirmation_Email extends WP_UnitTestCase {
	public function test_email_contains_submission_time() {
		$entry = formflow_create_test_entry( array( 'time' => '14:00' ) );
		$body  = formflow_get_confirmation_email_body( $entry );
		$this->assertStringContainsString( '14:00', $body );
	}
}
`;

const EMAIL_TEST_MODIFIED = `<?php
/**
 * Tests for form confirmation email.
 *
 * @package FormFlow
 */

class Test_Form_Confirmation_Email extends WP_UnitTestCase {
	public function test_email_contains_submission_time() {
		$entry = formflow_create_test_entry( array( 'time' => '14:00' ) );
		$body  = formflow_get_confirmation_email_body( $entry );
		$this->assertStringContainsString( '14:00', $body );
	}

	public function test_email_contains_timezone() {
		$entry = formflow_create_test_entry(
			array(
				'time'     => '14:00',
				'timezone' => 'Europe/Berlin',
			)
		);
		$body = formflow_get_confirmation_email_body( $entry );
		$this->assertStringContainsString( 'Time zone', $body );
		$this->assertStringContainsString( 'Europe/Berlin', $body );
	}
}
`;

const LICENSE_ORIGINAL = `<?php
/**
 * License settings field renderer.
 *
 * @package FormFlow
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function formflow_render_license_field() {
	$opts = get_option( 'formflow_license', array() );
	$key  = $opts['key'];
	?>
	<input type="text" name="formflow_license[key]" value="<?php echo $key; ?>" class="regular-text" />
	<?php
	$status = formflow_license_status( $key );
	echo '<p class="description">' . $status->message . '</p>';
}
`;

const LICENSE_FINAL = `<?php
/**
 * License settings field renderer.
 *
 * @package FormFlow
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function formflow_render_license_field() {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}

	$opts = get_option( 'formflow_license', array() );
	$key  = isset( $opts['key'] ) ? (string) $opts['key'] : '';
	?>
	<input
		type="text"
		name="formflow_license[key]"
		value="<?php echo esc_attr( $key ); ?>"
		class="regular-text"
	/>
	<?php
	$status = formflow_license_status( $key );
	$message = is_object( $status ) && isset( $status->message )
		? (string) $status->message
		: __( 'Enter a license key to activate updates.', 'formflow' );
	echo '<p class="description">' . esc_html( $message ) . '</p>';
}
`;

const ENTRY_LOOKUP_ORIGINAL = `<?php
/**
 * Entry lookup by submitter email.
 *
 * @package FormFlow
 */

function formflow_get_entries_by_email( $email ) {
	global $wpdb;
	$sql = "SELECT * FROM {$wpdb->prefix}formflow_entries WHERE email = '{$email}'";
	return $wpdb->get_results( $sql );
}
`;

const ENTRY_LOOKUP_FINAL_FAIL = `<?php
/**
 * Entry lookup by submitter email — draft after 3 repair attempts.
 *
 * @package FormFlow
 */

function formflow_get_entries_by_email( $email ) {
	global $wpdb;

	if ( empty( $email ) ) {
		return array();
	}

	$email = sanitize_email( wp_unslash( $email ) );

	// TODO(human): confirm whether a logged-out submitter should hit this query
	// without a capability gate — PHPStan still flags mixed return.
	$sql = $wpdb->prepare(
		"SELECT entry_id, form_id, status FROM {$wpdb->prefix}formflow_entries WHERE email = %s",
		$email
	);

	$results = $wpdb->get_results( $sql );
	return is_array( $results ) ? $results : array();
}
`;

function baseStages(
  overrides: Partial<Record<string, Partial<Run["stages"][number]>>> = {}
): Run["stages"] {
  const keys = [
    "intake",
    "clarify",
    "plan",
    "generate",
    "verify",
    "present",
  ] as const;
  return keys.map((key) => ({
    key,
    status: "pending" as const,
    startedAt: null,
    durationSec: null,
    input: "",
    output: "",
    logs: [],
    ...overrides[key],
  }));
}

export const RUNS: Run[] = [
  // 1 — Clean pass on first attempt (detailed)
  {
    id: "run-001",
    title: "Add time zone line to form confirmation email",
    plugin: "FormFlow",
    requester: { name: "Maya Chen", role: "support" },
    status: "passed",
    currentStage: "present",
    repairAttempts: 0,
    costUsd: 1.84,
    durationSec: 312,
    promptVersion: "1.3",
    rulesVersion: "0.4",
    model: "claude-sonnet-4",
    createdAt: "2026-03-14T09:02:00Z",
    specId: "spec-001",
    spec: "People are confused because the form confirmation email doesn't show the time zone. Add a time zone line to the email.",
    specFields: {
      whatUserSees: "Confirmation email shows date and time but no time zone.",
      whatTheyExpect: "A clear 'Time zone: Europe/Berlin' (or site TZ) line under the time.",
      scenario:
        "Submit a form as someone in a different TZ than the site; open the confirmation email.",
      screenArea: "Submitter email — form confirmation",
      urgency: "medium",
    },
    stages: baseStages({
      intake: {
        status: "done",
        startedAt: "2026-03-14T09:02:00Z",
        durationSec: 4,
        input: JSON.stringify({ plugin: "FormFlow", urgency: "medium" }, null, 2),
        output: "Normalized intake fields; routed to clarifier.",
        logs: [
          "[09:02:01] intake.start",
          "[09:02:02] plugin.resolve slug=formflow",
          "[09:02:04] intake.complete",
        ],
      },
      clarify: {
        status: "done",
        startedAt: "2026-03-14T09:02:05Z",
        durationSec: 48,
        input: "spec text",
        output: "3 acceptance criteria confirmed",
        logs: [
          "[09:02:05] clarifier.start version=1.3",
          "[09:02:52] clarifier.criteria_locked count=3",
        ],
        clarifyThread: [
          {
            author: "ai",
            text: "Should the time zone come from the entry's stored TZ, or always use the site's WordPress timezone setting?",
            timestamp: "2026-03-14T09:02:12Z",
          },
          {
            author: "requester",
            text: "Use the entry's timezone if we have it, otherwise fall back to the site timezone.",
            timestamp: "2026-03-14T09:02:28Z",
          },
          {
            author: "ai",
            text: "Where should the line appear — directly under the Time row?",
            timestamp: "2026-03-14T09:02:35Z",
          },
          {
            author: "requester",
            text: "Yes, right under Time. Label it 'Time zone'.",
            timestamp: "2026-03-14T09:02:44Z",
          },
        ],
        acceptanceCriteria: [
          {
            id: "ac1",
            text: "Confirmation email includes a 'Time zone' line under Time.",
            confirmed: true,
          },
          {
            id: "ac2",
            text: "Prefer entry timezone; fall back to wp_timezone_string().",
            confirmed: true,
          },
          {
            id: "ac3",
            text: "PHPUnit asserts timezone label and value appear in email body.",
            confirmed: true,
          },
        ],
      },
      plan: {
        status: "done",
        startedAt: "2026-03-14T09:02:53Z",
        durationSec: 36,
        input: "acceptance criteria",
        output: "plan v1",
        logs: ["[09:03:28] planner.complete files=4"],
        plan: {
          summary:
            "Extend the confirmation email template and add a focused PHPUnit assertion.",
          filesToTouch: [
            {
              path: "templates/emails/form-confirmation.php",
              action: "modify",
              rationale: "Render timezone line with escaping.",
            },
            {
              path: "includes/Entry.php",
              action: "modify",
              rationale: "Ensure get_timezone() returns stored or null.",
            },
            {
              path: "tests/test-form-confirmation-email.php",
              action: "modify",
              rationale: "Assert timezone in body.",
            },
            {
              path: "readme.txt",
              action: "modify",
              rationale: "Changelog entry for 1.8.2.",
            },
          ],
          testsToAdd: [
            "test_email_contains_timezone — entry with Europe/Berlin",
            "Fallback path when entry timezone empty",
          ],
          risks: [
            {
              description: "Older entries may lack timezone meta",
              mitigation: "Fall back to wp_timezone_string()",
            },
          ],
        },
      },
      generate: {
        status: "done",
        startedAt: "2026-03-14T09:03:30Z",
        durationSec: 92,
        input: "plan v1",
        output: "4 files patched",
        logs: [
          "[09:03:31] generator.start model=claude-sonnet-4",
          "[09:04:58] generator.diff_ready files=4",
        ],
        diffs: [
          {
            path: "templates/emails/form-confirmation.php",
            language: "php",
            original: EMAIL_DIFF_ORIGINAL,
            modified: EMAIL_DIFF_MODIFIED,
          },
          {
            path: "tests/test-form-confirmation-email.php",
            language: "php",
            original: EMAIL_TEST_ORIGINAL,
            modified: EMAIL_TEST_MODIFIED,
          },
          {
            path: "readme.txt",
            language: "plaintext",
            original: `== Changelog ==

= 1.8.1 =
* Fix blank License settings screen when no key is saved
`,
            modified: `== Changelog ==

= 1.8.2 =
* Show time zone on form confirmation emails

= 1.8.1 =
* Fix blank License settings screen when no key is saved
`,
          },
          {
            path: "CHANGELOG.md",
            language: "markdown",
            original: `## 1.8.1
- Fix blank License settings screen when no key is saved
`,
            modified: `## 1.8.2
- Show time zone on form confirmation emails

## 1.8.1
- Fix blank License settings screen when no key is saved
`,
          },
        ],
      },
      verify: {
        status: "done",
        startedAt: "2026-03-14T09:05:02Z",
        durationSec: 118,
        input: "generated patch",
        output: "all checks pass attempt 1",
        logs: [
          "[09:05:03] verify.attempt=1",
          "[09:07:00] verify.pass",
        ],
        verifyAttempts: [
          {
            attempt: 1,
            checks: [
              { name: "PHPCS", status: "pass", findings: [] },
              { name: "PHPStan", status: "pass", findings: [] },
              { name: "Plugin Check", status: "pass", findings: [] },
              { name: "PHPUnit", status: "pass", findings: [] },
              { name: "Boot test", status: "pass", findings: [] },
              { name: "Security rules", status: "pass", findings: [] },
            ],
          },
        ],
      },
      present: {
        status: "done",
        startedAt: "2026-03-14T09:07:01Z",
        durationSec: 11,
        input: "verify report",
        output: "PR draft ready",
        logs: ["[09:07:12] present.pr_summary_ready"],
        present: {
          prTitle: "Show time zone on form confirmation emails",
          prDescription: `## Summary
Submitters were confused when confirmation emails omitted the time zone. This adds a **Time zone** line under Time, preferring the entry's stored timezone and falling back to the site timezone.

## Test plan
- [x] PHPUnit: timezone appears in email body
- [ ] Manual: submit a form, inspect confirmation email HTML
`,
          verificationReport:
            "Attempt 1/1 — PHPCS ✓ PHPStan ✓ Plugin Check ✓ PHPUnit ✓ Boot ✓ Security ✓",
          checklist: [
            { label: "Acceptance criteria covered", checked: true },
            { label: "Tests added", checked: true },
            { label: "readme.txt changelog updated", checked: true },
            { label: "No security findings", checked: true },
          ],
          banner: "PASS",
        },
      },
    }),
  },

  // 2a — Earlier factory run of the license request (failed)
  {
    id: "run-002a",
    requestId: "run-002",
    title: "Fix blank license settings screen when key is empty",
    plugin: "FormFlow",
    requester: { name: "Jon Alvarez", role: "pm" },
    status: "failed",
    currentStage: "present",
    repairAttempts: 3,
    costUsd: 3.88,
    durationSec: 540,
    promptVersion: "1.2",
    rulesVersion: "0.3",
    model: "claude-sonnet-4",
    createdAt: "2026-03-11T16:20:00Z",
    specId: "spec-002",
    spec: "Admin settings page shows a blank screen when the license key field is empty. Support keeps getting tickets after trial installs.",
    specFields: {
      whatUserSees: "White/blank FormFlow → Settings → License tab when key never saved.",
      whatTheyExpect: "Page loads with empty input and a friendly description.",
      scenario: "Fresh install, open License settings without entering a key.",
      screenArea: "WP Admin → FormFlow → Settings → License",
      urgency: "high",
    },
    stages: baseStages({
      intake: {
        status: "done",
        startedAt: "2026-03-11T16:20:00Z",
        durationSec: 4,
        logs: ["[16:20:01] intake.complete"],
      },
      clarify: {
        status: "done",
        startedAt: "2026-03-11T16:20:05Z",
        durationSec: 52,
        logs: ["[16:20:57] clarifier.criteria_locked"],
        clarifyThread: [
          {
            author: "ai",
            text: "Should the empty License tab show a notice, or just the empty field?",
            timestamp: "2026-03-11T16:20:20Z",
          },
          {
            author: "requester",
            text: "Show the empty field and a short explanation. Do not hide the tab.",
            timestamp: "2026-03-11T16:20:48Z",
          },
        ],
        acceptanceCriteria: [
          {
            id: "ac-002a-1",
            text: "License tab renders when no key is saved",
            confirmed: true,
          },
        ],
      },
      plan: {
        status: "done",
        startedAt: "2026-03-11T16:21:00Z",
        durationSec: 30,
        logs: ["[16:21:30] plan.ready"],
        plan: {
          summary: "Guard missing license option and render the form.",
          filesToTouch: [
            {
              path: "includes/Admin/LicenseSettings.php",
              action: "modify",
              rationale: "The tab fatals when the option is empty.",
            },
          ],
          testsToAdd: ["License tab renders with an empty key"],
          risks: [
            {
              description: "Hiding the tab would strand support staff.",
              mitigation: "Always render the form.",
            },
          ],
        },
      },
      generate: {
        status: "done",
        startedAt: "2026-03-11T16:21:35Z",
        durationSec: 95,
        logs: ["[16:23:10] generate.patch_ready"],
        diffs: [],
      },
      verify: {
        status: "failed",
        startedAt: "2026-03-11T16:23:15Z",
        durationSec: 340,
        logs: [
          "[16:23:16] verify.attempt=1 fail",
          "[16:25:40] repair.attempt=1",
          "[16:27:10] verify.attempt=2 fail",
          "[16:28:40] repair.attempt=2",
          "[16:29:50] verify.attempt=3 fail",
        ],
        verifyAttempts: [
          {
            attempt: 1,
            checks: [
              {
                name: "PHPCS",
                status: "fail",
                findings: [
                  {
                    file: "includes/Admin/LicenseSettings.php",
                    line: 22,
                    rule: "WordPress.Security.EscapeOutput.OutputNotEscaped",
                    message: "All output should be run through an escaping function (see esc_attr).",
                    severity: "error",
                  },
                ],
              },
              { name: "PHPStan", status: "fail", findings: [
                {
                  file: "includes/Admin/LicenseSettings.php",
                  line: 25,
                  rule: "property.nonObject",
                  message: "Cannot access property $message on mixed.",
                  severity: "error",
                },
              ] },
              { name: "Plugin Check", status: "pass", findings: [] },
              { name: "PHPUnit", status: "fail", findings: [
                {
                  file: "tests/Admin/LicenseSettingsTest.php",
                  line: 41,
                  rule: "PHPUnit",
                  message: "Empty license key still fatals the settings screen.",
                  severity: "error",
                },
              ] },
              { name: "Boot test", status: "pass", findings: [] },
              { name: "Security rules", status: "pass", findings: [] },
            ],
          },
          {
            attempt: 3,
            checks: [
              { name: "PHPCS", status: "pass", findings: [] },
              {
                name: "PHPStan",
                status: "fail",
                findings: [
                  {
                    file: "includes/Admin/LicenseSettings.php",
                    line: 25,
                    rule: "property.nonObject",
                    message: "Cannot access property $message on mixed.",
                    severity: "error",
                  },
                ],
              },
              { name: "Plugin Check", status: "pass", findings: [] },
              {
                name: "PHPUnit",
                status: "fail",
                findings: [
                  {
                    file: "tests/Admin/LicenseSettingsTest.php",
                    line: 41,
                    rule: "PHPUnit",
                    message: "Empty license key still fatals the settings screen.",
                    severity: "error",
                  },
                ],
              },
              { name: "Boot test", status: "pass", findings: [] },
              { name: "Security rules", status: "pass", findings: [] },
            ],
          },
        ],
      },
      present: {
        status: "done",
        startedAt: "2026-03-11T16:29:00Z",
        durationSec: 8,
        logs: ["fail"],
        present: {
          prTitle: "Keep License settings usable when no key is saved",
          prDescription: "First factory run. Repair cap reached with remaining PHPStan and PHPUnit failures.",
          verificationReport: "FAIL after 3 attempts",
          checklist: [{ label: "License tab renders with empty key", checked: false }],
          banner: "FAIL",
        },
      },
    }),
  },

  // 2 — Passed after 2 repair attempts (detailed)
  {
    id: "run-002",
    requestId: "run-002",
    title: "Fix blank license settings screen when key is empty",
    plugin: "FormFlow",
    requester: { name: "Jon Alvarez", role: "pm" },
    status: "passed",
    currentStage: "present",
    repairAttempts: 2,
    costUsd: 4.62,
    durationSec: 687,
    promptVersion: "1.3",
    rulesVersion: "0.4",
    model: "claude-sonnet-4",
    createdAt: "2026-03-12T14:10:00Z",
    specId: "spec-002",
    spec: "Admin settings page shows a blank screen when the license key field is empty. Support keeps getting tickets after trial installs.",
    specFields: {
      whatUserSees: "White/blank FormFlow → Settings → License tab when key never saved.",
      whatTheyExpect: "Page loads with empty input and a friendly description.",
      scenario: "Fresh install, open License settings without entering a key.",
      screenArea: "WP Admin → FormFlow → Settings → License",
      urgency: "high",
    },
    stages: baseStages({
      intake: {
        status: "done",
        startedAt: "2026-03-12T14:10:00Z",
        durationSec: 5,
        input: "{}",
        output: "intake ok",
        logs: ["[14:10:05] intake.complete"],
      },
      clarify: {
        status: "done",
        startedAt: "2026-03-12T14:10:06Z",
        durationSec: 62,
        input: "spec",
        output: "criteria locked",
        logs: ["[14:11:08] clarifier.complete"],
        clarifyThread: [
          {
            author: "ai",
            text: "Is the blank screen a PHP fatal/notice, or a JS error emptying the DOM?",
            timestamp: "2026-03-12T14:10:15Z",
          },
          {
            author: "requester",
            text: "With WP_DEBUG on we see Trying to access array offset on value of type null for $opts['key'], then a TypeError on $status->message.",
            timestamp: "2026-03-12T14:10:40Z",
          },
          {
            author: "ai",
            text: "Should empty key show a soft prompt to enter a license, not an error?",
            timestamp: "2026-03-12T14:10:48Z",
          },
          {
            author: "requester",
            text: "Yes — empty field + description to enter a key. No fatals.",
            timestamp: "2026-03-12T14:11:00Z",
          },
        ],
        acceptanceCriteria: [
          {
            id: "ac1",
            text: "License tab renders when option missing or key empty.",
            confirmed: true,
          },
          {
            id: "ac2",
            text: "Input value escaped with esc_attr; description with esc_html.",
            confirmed: true,
          },
          {
            id: "ac3",
            text: "Capability check before rendering privileged field.",
            confirmed: true,
          },
        ],
      },
      plan: {
        status: "done",
        startedAt: "2026-03-12T14:11:10Z",
        durationSec: 40,
        input: "criteria",
        output: "plan",
        logs: ["[14:11:50] planner.complete"],
        plan: {
          summary: "Harden license field renderer against missing option shape.",
          filesToTouch: [
            {
              path: "includes/Admin/LicenseSettings.php",
              action: "modify",
              rationale: "Defensive defaults + escaping + cap check.",
            },
            {
              path: "tests/Admin/test-license-settings.php",
              action: "create",
              rationale: "Cover empty option and empty key.",
            },
            {
              path: "readme.txt",
              action: "modify",
              rationale: "Changelog.",
            },
          ],
          testsToAdd: [
            "test_render_with_missing_option",
            "test_render_with_empty_key",
          ],
          risks: [
            {
              description: "license_status() may still return non-object",
              mitigation: "Guard message extraction",
            },
          ],
        },
      },
      generate: {
        status: "done",
        startedAt: "2026-03-12T14:11:55Z",
        durationSec: 140,
        input: "plan",
        output: "patch after repairs",
        logs: [
          "[14:12:00] generator.start",
          "[14:14:10] generator.diff_ready",
        ],
        diffs: [
          {
            path: "includes/Admin/LicenseSettings.php",
            language: "php",
            original: LICENSE_ORIGINAL,
            modified: LICENSE_FINAL,
          },
          {
            path: "tests/Admin/test-license-settings.php",
            language: "php",
            original: "",
            modified: `<?php
class Test_License_Settings extends WP_UnitTestCase {
	public function test_render_with_missing_option() {
		delete_option( 'formflow_license' );
		ob_start();
		formflow_render_license_field();
		$html = ob_get_clean();
		$this->assertStringContainsString( 'name="formflow_license[key]"', $html );
		$this->assertStringContainsString( 'Enter a license key', $html );
	}
}
`,
          },
          {
            path: "readme.txt",
            language: "plaintext",
            original: `== Changelog ==

= 1.8.0 =
* Conditional logic UI refresh
`,
            modified: `== Changelog ==

= 1.8.1 =
* Fix blank License settings screen when no key is saved

= 1.8.0 =
* Conditional logic UI refresh
`,
          },
        ],
      },
      verify: {
        status: "done",
        startedAt: "2026-03-12T14:14:15Z",
        durationSec: 380,
        input: "patch",
        output: "pass on attempt 3 (2 repairs)",
        logs: [
          "[14:14:16] verify.attempt=1 fail",
          "[14:16:40] repair.attempt=1",
          "[14:18:10] verify.attempt=2 fail",
          "[14:20:00] repair.attempt=2",
          "[14:21:30] verify.attempt=3 pass",
        ],
        verifyAttempts: [
          {
            attempt: 1,
            checks: [
              {
                name: "PHPCS",
                status: "fail",
                findings: [
                  {
                    file: "includes/Admin/LicenseSettings.php",
                    line: 22,
                    rule: "WordPress.Security.EscapeOutput.OutputNotEscaped",
                    message: "All output should be run through an escaping function (see esc_attr).",
                    severity: "error",
                    resolvedInAttempt: 3,
                  },
                ],
              },
              {
                name: "PHPStan",
                status: "fail",
                findings: [
                  {
                    file: "includes/Admin/LicenseSettings.php",
                    line: 25,
                    rule: "property.nonObject",
                    message: "Cannot access property $message on mixed.",
                    severity: "error",
                    resolvedInAttempt: 3,
                  },
                ],
              },
              {
                name: "Plugin Check",
                status: "fail",
                findings: [
                  {
                    file: "includes/Admin/LicenseSettings.php",
                    line: 25,
                    rule: "late-escaping",
                    message: "Output not escaped at point of echo (late escaping).",
                    severity: "error",
                    resolvedInAttempt: 3,
                  },
                ],
              },
              { name: "PHPUnit", status: "pass", findings: [] },
              { name: "Boot test", status: "pass", findings: [] },
              {
                name: "Security rules",
                status: "fail",
                findings: [
                  {
                    file: "includes/Admin/LicenseSettings.php",
                    line: 14,
                    rule: "SEC.Cap.Missing",
                    message: "Privileged settings renderer missing current_user_can check.",
                    severity: "error",
                    resolvedInAttempt: 2,
                  },
                ],
              },
            ],
          },
          {
            attempt: 2,
            checks: [
              {
                name: "PHPCS",
                status: "fail",
                findings: [
                  {
                    file: "includes/Admin/LicenseSettings.php",
                    line: 24,
                    rule: "WordPress.Security.EscapeOutput.OutputNotEscaped",
                    message: "All output should be run through an escaping function (see esc_attr).",
                    severity: "error",
                    resolvedInAttempt: 3,
                  },
                ],
              },
              {
                name: "PHPStan",
                status: "fail",
                findings: [
                  {
                    file: "includes/Admin/LicenseSettings.php",
                    line: 27,
                    rule: "property.nonObject",
                    message: "Cannot access property $message on mixed.",
                    severity: "error",
                    resolvedInAttempt: 3,
                  },
                ],
              },
              {
                name: "Plugin Check",
                status: "fail",
                findings: [
                  {
                    file: "includes/Admin/LicenseSettings.php",
                    line: 27,
                    rule: "late-escaping",
                    message: "Output not escaped at point of echo (late escaping).",
                    severity: "error",
                    resolvedInAttempt: 3,
                  },
                ],
              },
              { name: "PHPUnit", status: "pass", findings: [] },
              { name: "Boot test", status: "pass", findings: [] },
              { name: "Security rules", status: "pass", findings: [] },
            ],
          },
          {
            attempt: 3,
            checks: [
              { name: "PHPCS", status: "pass", findings: [] },
              { name: "PHPStan", status: "pass", findings: [] },
              { name: "Plugin Check", status: "pass", findings: [] },
              { name: "PHPUnit", status: "pass", findings: [] },
              { name: "Boot test", status: "pass", findings: [] },
              { name: "Security rules", status: "pass", findings: [] },
            ],
          },
        ],
      },
      present: {
        status: "done",
        startedAt: "2026-03-12T14:21:35Z",
        durationSec: 12,
        input: "report",
        output: "PR ready",
        logs: ["[14:21:47] present.complete"],
        present: {
          prTitle: "Fix blank License settings screen when key is empty",
          prDescription: `## Summary
Fresh installs white-screened the License tab because the renderer assumed \`formflow_license['key']\` and a status object always existed. Adds defensive defaults, capability check, and proper escaping.

## Repairs
- Attempt 1: missing cap check + unescaped output + PHPStan mixed
- Attempt 2: cap fixed; escaping/PHPStan remained
- Attempt 3: all green
`,
          verificationReport:
            "Attempt 3/3 — all checks pass (2 repair cycles)",
          checklist: [
            { label: "Acceptance criteria covered", checked: true },
            { label: "Findings from attempts 1–2 resolved", checked: true },
            { label: "Tests for empty option", checked: true },
          ],
          banner: "PASS",
        },
      },
    }),
  },

  // 3a — Earlier factory run of the SQL injection request (failed)
  {
    id: "run-003a",
    requestId: "run-003",
    title: "Harden entry lookup by email against SQL injection",
    plugin: "FormFlow",
    requester: { name: "Priya Nair", role: "cto" },
    status: "failed",
    currentStage: "present",
    repairAttempts: 3,
    costUsd: 5.4,
    durationSec: 710,
    promptVersion: "1.2",
    rulesVersion: "0.3",
    model: "claude-sonnet-4",
    createdAt: "2026-03-09T18:10:00Z",
    specId: "spec-005",
    spec: "Security review flagged that form entries are loaded with the submitter email dropped straight into SQL. Please prepare a safe query and open a draft PR even if we cannot fully decide public-form auth.",
    specFields: {
      whatUserSees: "Entry search still works, but the security report marks formflow_get_entries_by_email as critical.",
      whatTheyExpect: "Prepared statements; clear decision on who may call the lookup.",
      scenario: "Admin entry search requests records for an email with quotes/special chars.",
      screenArea: "WP Admin → FormFlow → Entries search AJAX",
      urgency: "critical",
    },
    stages: baseStages({
      intake: { status: "done", startedAt: "2026-03-09T18:10:00Z", durationSec: 4, logs: ["ok"] },
      clarify: {
        status: "done",
        startedAt: "2026-03-09T18:10:05Z",
        durationSec: 60,
        logs: ["ok"],
        clarifyThread: [
          {
            author: "ai",
            text: "Should a logged-out submitter be able to look up entries by email?",
            timestamp: "2026-03-09T18:10:25Z",
          },
          {
            author: "requester",
            text: "Prepare the query now. Leave the public-form authorization question for a person.",
            timestamp: "2026-03-09T18:10:55Z",
          },
        ],
        acceptanceCriteria: [
          {
            id: "ac-003a-1",
            text: "Email lookup uses a prepared statement",
            confirmed: true,
          },
        ],
      },
      plan: {
        status: "done",
        startedAt: "2026-03-09T18:11:10Z",
        durationSec: 28,
        logs: ["ok"],
        plan: {
          summary: "Replace concatenated SQL with $wpdb->prepare.",
          filesToTouch: [
            {
              path: "includes/Entries/Query.php",
              action: "modify",
              rationale: "The email is interpolated into SQL.",
            },
          ],
          testsToAdd: ["Lookup rejects quoted email payloads"],
          risks: [
            {
              description: "Public-form authorization is still undecided.",
              mitigation: "Leave TODO(human) if a policy choice is required.",
            },
          ],
        },
      },
      generate: { status: "done", startedAt: "2026-03-09T18:11:45Z", durationSec: 110, logs: ["ok"], diffs: [] },
      verify: {
        status: "failed",
        startedAt: "2026-03-09T18:13:40Z",
        durationSec: 480,
        logs: ["verify.attempt=3 fail"],
        verifyAttempts: [
          {
            attempt: 3,
            checks: [
              { name: "PHPCS", status: "pass", findings: [] },
              { name: "PHPStan", status: "pass", findings: [] },
              { name: "Plugin Check", status: "pass", findings: [] },
              { name: "PHPUnit", status: "pass", findings: [] },
              { name: "Boot test", status: "pass", findings: [] },
              {
                name: "Security rules",
                status: "fail",
                findings: [
                  {
                    file: "includes/Entries/Query.php",
                    line: 64,
                    rule: "SEC.SQL.Interpolated",
                    message: "Email is still concatenated into SQL on one fallback path.",
                    severity: "error",
                  },
                ],
              },
            ],
          },
        ],
      },
      present: {
        status: "done",
        startedAt: "2026-03-09T18:21:50Z",
        durationSec: 8,
        logs: ["fail"],
        present: {
          prTitle: "Prepare FormFlow entry lookup by email",
          prDescription: "First factory run. Security rules still fail after the repair cap.",
          verificationReport: "FAIL after 3 attempts",
          checklist: [{ label: "Prepared statement on every lookup path", checked: false }],
          banner: "FAIL",
        },
      },
    }),
  },

  // 3 — Failed after 3 attempts → needs_human (detailed)
  {
    id: "run-003",
    requestId: "run-003",
    title: "Harden entry lookup by email against SQL injection",
    plugin: "FormFlow",
    requester: { name: "Priya Nair", role: "cto" },
    status: "needs_human",
    currentStage: "present",
    repairAttempts: 3,
    costUsd: 7.15,
    durationSec: 942,
    promptVersion: "1.3",
    rulesVersion: "0.4",
    model: "claude-sonnet-4",
    createdAt: "2026-03-10T16:00:00Z",
    specId: "spec-005",
    spec: "Security review flagged that form entries are loaded with the submitter email dropped straight into SQL. Please prepare a safe query and open a draft PR even if we cannot fully decide public-form auth.",
    specFields: {
      whatUserSees: "Entry search still works, but the security report marks formflow_get_entries_by_email as critical.",
      whatTheyExpect: "Prepared statements; clear decision on who may call the lookup.",
      scenario: "Admin entry search requests records for an email with quotes/special chars.",
      screenArea: "WP Admin → FormFlow → Entries search AJAX",
      urgency: "critical",
    },
    stages: baseStages({
      intake: {
        status: "done",
        startedAt: "2026-03-10T16:00:00Z",
        durationSec: 6,
        input: "{}",
        output: "ok",
        logs: ["[16:00:06] intake.complete"],
      },
      clarify: {
        status: "done",
        startedAt: "2026-03-10T16:00:07Z",
        durationSec: 90,
        input: "spec",
        output: "criteria",
        logs: ["[16:01:37] clarifier.complete"],
        clarifyThread: [
          {
            author: "ai",
            text: "Should a logged-out submitter continue calling this function directly, or only via a nonced AJAX action?",
            timestamp: "2026-03-10T16:00:20Z",
          },
          {
            author: "requester",
            text: "I am not sure — open a draft if that stays ambiguous. Priority is prepared SQL.",
            timestamp: "2026-03-10T16:01:10Z",
          },
        ],
        acceptanceCriteria: [
          {
            id: "ac1",
            text: "Use $wpdb->prepare for entry email lookup.",
            confirmed: true,
          },
          {
            id: "ac2",
            text: "Sanitize email input.",
            confirmed: true,
          },
          {
            id: "ac3",
            text: "Document auth decision for public form lookups (may need human).",
            confirmed: true,
          },
        ],
      },
      plan: {
        status: "done",
        startedAt: "2026-03-10T16:01:40Z",
        durationSec: 45,
        input: "criteria",
        output: "plan",
        logs: ["[16:02:25] planner.complete"],
        plan: {
          summary: "Replace interpolated SQL; leave auth policy for reviewer if unclear.",
          filesToTouch: [
            {
              path: "includes/Entries/Lookup.php",
              action: "modify",
              rationale: "Prepared query + sanitize.",
            },
            {
              path: "tests/Entries/test-lookup.php",
              action: "create",
              rationale: "Quote characters in submitter email.",
            },
          ],
          testsToAdd: ["test_lookup_with_quoted_email"],
          risks: [
            {
              description: "Capability gate may break public form status lookups",
              mitigation: "Escalate to human if model cannot decide",
            },
          ],
        },
      },
      generate: {
        status: "done",
        startedAt: "2026-03-10T16:02:30Z",
        durationSec: 200,
        input: "plan",
        output: "draft after 3 repairs",
        logs: ["[16:05:50] generator.final_draft"],
        diffs: [
          {
            path: "includes/Entries/Lookup.php",
            language: "php",
            original: ENTRY_LOOKUP_ORIGINAL,
            modified: ENTRY_LOOKUP_FINAL_FAIL,
          },
          {
            path: "tests/Entries/test-lookup.php",
            language: "php",
            original: "",
            modified: `<?php
class Test_Entry_Lookup extends WP_UnitTestCase {
	public function test_lookup_with_quoted_email() {
		$entries = formflow_get_entries_by_email( "o'brien@example.com" );
		$this->assertIsArray( $entries );
	}
}
`,
          },
        ],
      },
      verify: {
        status: "failed",
        startedAt: "2026-03-10T16:06:00Z",
        durationSec: 520,
        input: "draft",
        output: "still failing after 3 repairs",
        logs: [
          "[16:06:01] verify.attempt=1",
          "[16:08:00] repair.1",
          "[16:10:00] verify.attempt=2",
          "[16:12:00] repair.2",
          "[16:14:00] verify.attempt=3",
          "[16:16:00] verify.exhausted → needs_human",
        ],
        verifyAttempts: [
          {
            attempt: 1,
            checks: [
              { name: "PHPCS", status: "pass", findings: [] },
              {
                name: "PHPStan",
                status: "fail",
                findings: [
                  {
                    file: "includes/Entries/Lookup.php",
                    line: 12,
                    rule: "return.type",
                    message: "Method should return array but returns array|object|null.",
                    severity: "error",
                    resolvedInAttempt: 3,
                  },
                ],
              },
              { name: "Plugin Check", status: "pass", findings: [] },
              { name: "PHPUnit", status: "pass", findings: [] },
              { name: "Boot test", status: "pass", findings: [] },
              {
                name: "Security rules",
                status: "fail",
                findings: [
                  {
                    file: "includes/Entries/Lookup.php",
                    line: 8,
                    rule: "SEC.SQL.Unprepared",
                    message: "Unprepared $wpdb query with interpolated submitter email.",
                    severity: "error",
                    resolvedInAttempt: 2,
                  },
                ],
              },
            ],
          },
          {
            attempt: 2,
            checks: [
              { name: "PHPCS", status: "pass", findings: [] },
              {
                name: "PHPStan",
                status: "fail",
                findings: [
                  {
                    file: "includes/Entries/Lookup.php",
                    line: 18,
                    rule: "return.type",
                    message: "Method should return array but returns array|object|null.",
                    severity: "error",
                    resolvedInAttempt: 3,
                  },
                ],
              },
              { name: "Plugin Check", status: "pass", findings: [] },
              { name: "PHPUnit", status: "pass", findings: [] },
              { name: "Boot test", status: "pass", findings: [] },
              {
                name: "Security rules",
                status: "fail",
                findings: [
                  {
                    file: "includes/Entries/Lookup.php",
                    line: 10,
                    rule: "SEC.Cap.Ambiguous",
                    message:
                      "Public form auth policy unresolved; capability gate may be incorrect.",
                    severity: "error",
                  },
                ],
              },
            ],
          },
          {
            attempt: 3,
            checks: [
              { name: "PHPCS", status: "pass", findings: [] },
              { name: "PHPStan", status: "pass", findings: [] },
              { name: "Plugin Check", status: "pass", findings: [] },
              { name: "PHPUnit", status: "pass", findings: [] },
              { name: "Boot test", status: "pass", findings: [] },
              {
                name: "Security rules",
                status: "fail",
                findings: [
                  {
                    file: "includes/Entries/Lookup.php",
                    line: 14,
                    rule: "SEC.Cap.Ambiguous",
                    message:
                      "TODO(human) remains: confirm public form access without capability gate.",
                    severity: "error",
                  },
                ],
              },
            ],
          },
        ],
      },
      present: {
        status: "done",
        startedAt: "2026-03-10T16:16:10Z",
        durationSec: 15,
        input: "failed verify",
        output: "needs_human draft PR",
        logs: ["[16:16:25] present.needs_human"],
        present: {
          prTitle: "[Needs human] Harden entry lookup by email (prepared SQL)",
          prDescription: `## Summary
Replaces interpolated SQL with \`$wpdb->prepare\`. After 3 repair attempts, **public-form authorization** is still unresolved — opening as draft for security review.

## Remaining finding
- SEC.Cap.Ambiguous on \`formflow_get_entries_by_email\`
`,
          verificationReport:
            "Attempt 3/3 — Security rules still failing (auth policy)",
          checklist: [
            { label: "Prepared SQL", checked: true },
            { label: "Sanitize input", checked: true },
            { label: "Auth policy decided", checked: false },
          ],
          banner: "NEEDS HUMAN",
        },
      },
    }),
  },

  // 4–14 additional runs across statuses
  {
    id: "run-004",
    title: "Show form name on entries hover tooltip",
    plugin: "FormFlow",
    requester: { name: "Elena Brooks", role: "dev" },
    status: "merged",
    currentStage: "present",
    repairAttempts: 1,
    costUsd: 2.41,
    durationSec: 401,
    promptVersion: "1.2",
    rulesVersion: "0.3",
    model: "claude-sonnet-4",
    createdAt: "2026-03-08T11:20:00Z",
    spec: "On the entries list, hovering a row only shows the submit time. Staff want the form name in the tooltip too.",
    specFields: {
      whatUserSees: "Tooltip shows time only.",
      whatTheyExpect: "Tooltip shows form name + time.",
      scenario: "Hover an entry row in the admin entries list.",
      screenArea: "WP Admin → FormFlow → Entries",
      urgency: "low",
    },
    stages: baseStages({
      intake: { status: "done", startedAt: "2026-03-08T11:20:00Z", durationSec: 3, logs: ["ok"] },
      clarify: { status: "done", startedAt: "2026-03-08T11:20:04Z", durationSec: 30, logs: ["ok"], clarifyThread: [], acceptanceCriteria: [] },
      plan: { status: "done", startedAt: "2026-03-08T11:20:40Z", durationSec: 25, logs: ["ok"], plan: { summary: "Extend tooltip JS data.", filesToTouch: [], testsToAdd: [], risks: [] } },
      generate: { status: "done", startedAt: "2026-03-08T11:21:10Z", durationSec: 80, logs: ["ok"], diffs: [] },
      verify: {
        status: "done",
        startedAt: "2026-03-08T11:22:30Z",
        durationSec: 200,
        logs: ["pass after 1 repair"],
        verifyAttempts: [
          {
            attempt: 1,
            checks: [
              { name: "PHPCS", status: "pass", findings: [] },
              { name: "PHPStan", status: "pass", findings: [] },
              { name: "Plugin Check", status: "fail", findings: [{ file: "assets/js/entries.js", line: 1, rule: "n/a", message: "Escaping in localized script HTML", severity: "warning", resolvedInAttempt: 2 }] },
              { name: "PHPUnit", status: "pass", findings: [] },
              { name: "Boot test", status: "pass", findings: [] },
              { name: "Security rules", status: "pass", findings: [] },
            ],
          },
          {
            attempt: 2,
            checks: [
              { name: "PHPCS", status: "pass", findings: [] },
              { name: "PHPStan", status: "pass", findings: [] },
              { name: "Plugin Check", status: "pass", findings: [] },
              { name: "PHPUnit", status: "pass", findings: [] },
              { name: "Boot test", status: "pass", findings: [] },
              { name: "Security rules", status: "pass", findings: [] },
            ],
          },
        ],
      },
      present: {
        status: "done",
        startedAt: "2026-03-08T11:26:00Z",
        durationSec: 10,
        logs: ["merged"],
        present: {
          prTitle: "Show form name in entries tooltip",
          prDescription: "Merged after light review.",
          verificationReport: "Pass after 1 repair",
          checklist: [{ label: "Merged", checked: true }],
          banner: "PASS",
        },
      },
    }),
  },
  {
    id: "run-005",
    title: "Add CSV export for form entries",
    plugin: "FormFlow",
    requester: { name: "Sam Ortiz", role: "pm" },
    status: "verifying",
    currentStage: "verify",
    repairAttempts: 1,
    costUsd: 3.2,
    durationSec: 540,
    promptVersion: "1.3",
    rulesVersion: "0.4",
    model: "claude-sonnet-4",
    createdAt: "2026-03-15T08:00:00Z",
    spec: "Marketing wants a button to download all form entries as CSV from the entries list. Nothing fancy — just the visible columns.",
    specFields: {
      whatUserSees: "No export on entries screen.",
      whatTheyExpect: "Export CSV button downloads current form's entries.",
      scenario: "Open Entries for Form #12 → Export CSV.",
      screenArea: "WP Admin → FormFlow → Entries",
      urgency: "medium",
    },
    stages: baseStages({
      intake: { status: "done", startedAt: "2026-03-15T08:00:00Z", durationSec: 4, logs: ["ok"] },
      clarify: {
        status: "done",
        startedAt: "2026-03-15T08:00:05Z",
        durationSec: 55,
        logs: ["ok"],
        clarifyThread: [
          { author: "ai", text: "Export all entries or only the current page/filter?", timestamp: "2026-03-15T08:00:20Z" },
          { author: "requester", text: "All entries for the selected form, respecting active filters.", timestamp: "2026-03-15T08:00:50Z" },
        ],
        acceptanceCriteria: [
          { id: "ac1", text: "Export CSV button on entries list", confirmed: true },
          { id: "ac2", text: "Respects active filters", confirmed: true },
        ],
      },
      plan: { status: "done", startedAt: "2026-03-15T08:01:00Z", durationSec: 40, logs: ["ok"], plan: { summary: "AJAX export with nonce + cap.", filesToTouch: [{ path: "includes/Admin/Export.php", action: "create", rationale: "CSV builder" }], testsToAdd: ["test_export_requires_nonce"], risks: [] } },
      generate: { status: "done", startedAt: "2026-03-15T08:01:45Z", durationSec: 120, logs: ["ok"], diffs: [] },
      verify: {
        status: "running",
        startedAt: "2026-03-15T08:04:00Z",
        durationSec: null,
        logs: ["[08:04:01] verify.attempt=2 running"],
        verifyAttempts: [
          {
            attempt: 1,
            checks: [
              { name: "PHPCS", status: "fail", findings: [{ file: "includes/Admin/Export.php", line: 40, rule: "WordPress.Security.NonceVerification", message: "Missing nonce verification", severity: "error" }] },
              { name: "PHPStan", status: "pass", findings: [] },
              { name: "Plugin Check", status: "pass", findings: [] },
              { name: "PHPUnit", status: "pass", findings: [] },
              { name: "Boot test", status: "pass", findings: [] },
              { name: "Security rules", status: "fail", findings: [{ file: "includes/Admin/Export.php", line: 40, rule: "SEC.Nonce.Missing", message: "Export handler mutates/reads without nonce", severity: "error" }] },
            ],
          },
          {
            attempt: 2,
            checks: [
              { name: "PHPCS", status: "pass", findings: [] },
              { name: "PHPStan", status: "pass", findings: [] },
              { name: "Plugin Check", status: "pass", findings: [] },
              { name: "PHPUnit", status: "skipped", findings: [] },
              { name: "Boot test", status: "skipped", findings: [] },
              { name: "Security rules", status: "skipped", findings: [] },
            ],
          },
        ],
      },
      present: { status: "pending", logs: [] },
    }),
  },
  {
    id: "run-006",
    title: "Hide unpublished forms from the form picker",
    plugin: "FormFlow",
    requester: { name: "Maya Chen", role: "support" },
    status: "generating",
    currentStage: "generate",
    repairAttempts: 0,
    costUsd: 0.95,
    durationSec: 180,
    promptVersion: "1.3",
    rulesVersion: "0.4",
    model: "claude-sonnet-4",
    createdAt: "2026-03-15T10:30:00Z",
    spec: "Draft forms still appear in the form picker shortcode, which looks broken. Please hide unpublished forms unless an admin opts in.",
    specFields: {
      whatUserSees: "Draft form names in the front-end picker.",
      whatTheyExpect: "Hidden unless 'Show unpublished forms' setting is on.",
      scenario: "Insert the form picker on a page that includes a draft form.",
      screenArea: "Front-end form picker shortcode",
      urgency: "medium",
    },
    stages: baseStages({
      intake: { status: "done", startedAt: "2026-03-15T10:30:00Z", durationSec: 3, logs: ["ok"] },
      clarify: { status: "done", startedAt: "2026-03-15T10:30:04Z", durationSec: 40, logs: ["ok"], clarifyThread: [], acceptanceCriteria: [{ id: "ac1", text: "Hide unpublished forms by default", confirmed: true }] },
      plan: { status: "done", startedAt: "2026-03-15T10:30:50Z", durationSec: 35, logs: ["ok"], plan: { summary: "Filter picker + setting.", filesToTouch: [], testsToAdd: [], risks: [] } },
      generate: { status: "running", startedAt: "2026-03-15T10:31:30Z", durationSec: null, logs: ["[10:32:00] generator.writing"], diffs: [] },
      verify: { status: "pending", logs: [] },
      present: { status: "pending", logs: [] },
    }),
  },
  {
    id: "run-007",
    title: "Clarify multi-step form progress label wording",
    plugin: "FormFlow",
    requester: { name: "Jon Alvarez", role: "pm" },
    status: "clarifying",
    currentStage: "clarify",
    repairAttempts: 0,
    costUsd: 0.22,
    durationSec: 45,
    promptVersion: "1.3",
    rulesVersion: "0.4",
    model: "claude-sonnet-4",
    createdAt: "2026-03-15T11:00:00Z",
    spec: "The progress text says 'Step 2 / 4' but some customers think that means 2 of 4 questions answered, not pages. Can we make the wording clearer?",
    specFields: {
      whatUserSees: "Step 2 / 4 under the progress bar.",
      whatTheyExpect: "Something like 'Page 2 of 4' or configurable label.",
      scenario: "Fill a 4-page FormFlow form.",
      screenArea: "Front-end multi-step form",
      urgency: "low",
    },
    stages: baseStages({
      intake: { status: "done", startedAt: "2026-03-15T11:00:00Z", durationSec: 3, logs: ["ok"] },
      clarify: {
        status: "running",
        startedAt: "2026-03-15T11:00:05Z",
        durationSec: null,
        logs: ["awaiting requester"],
        clarifyThread: [
          {
            author: "ai",
            text: "Do you want a fixed string 'Page X of Y', or a setting so merchants can customize the template?",
            timestamp: "2026-03-15T11:00:20Z",
          },
        ],
        acceptanceCriteria: [],
      },
      plan: { status: "pending", logs: [] },
      generate: { status: "pending", logs: [] },
      verify: { status: "pending", logs: [] },
      present: { status: "pending", logs: [] },
    }),
  },
  {
    id: "run-008",
    title: "Block submissions when a form is closed",
    plugin: "FormFlow",
    requester: { name: "Elena Brooks", role: "dev" },
    status: "awaiting_plan",
    currentStage: "plan",
    repairAttempts: 0,
    costUsd: 0.55,
    durationSec: 95,
    promptVersion: "1.3",
    rulesVersion: "0.4",
    model: "claude-sonnet-4",
    createdAt: "2026-03-15T09:15:00Z",
    spec: "We added a 'Closed' flag on forms. Visitors can still submit those forms. Please stop submissions when the form is flagged.",
    specFields: {
      whatUserSees: "Closed forms still accept submissions.",
      whatTheyExpect: "Submit disabled; clear message if the form is opened directly.",
      scenario: "Flag a form as closed → try to submit from the embed.",
      screenArea: "Front-end embedded form",
      urgency: "high",
    },
    stages: baseStages({
      intake: { status: "done", startedAt: "2026-03-15T09:15:00Z", durationSec: 4, logs: ["ok"] },
      clarify: {
        status: "done",
        startedAt: "2026-03-15T09:15:05Z",
        durationSec: 50,
        logs: ["ok"],
        clarifyThread: [
          { author: "ai", text: "Hide the form entirely, or show it disabled with 'This form is closed'?", timestamp: "2026-03-15T09:15:20Z" },
          { author: "requester", text: "Show disabled with message. Also block server-side.", timestamp: "2026-03-15T09:15:45Z" },
        ],
        acceptanceCriteria: [
          { id: "ac1", text: "UI disabled state + server-side rejection", confirmed: true },
        ],
      },
      plan: {
        status: "done",
        startedAt: "2026-03-15T09:16:00Z",
        durationSec: 42,
        logs: ["[09:16:10] planner.exploring codebase", "[09:16:42] plan ready for approval"],
        plan: {
          summary: "Disable the submit button on closed forms, show a clear closed message, and reject the server-side submit.",
          filesToTouch: [
            { path: "includes/class-formflow-embed.php", action: "modify", rationale: "Render the closed state on the public form." },
            { path: "includes/class-formflow-submit.php", action: "modify", rationale: "Reject submissions when the closed flag is set." },
            { path: "tests/test-closed-form.php", action: "create", rationale: "Cover the disabled UI and the server-side rejection." },
          ],
          testsToAdd: ["Closed form shows the message", "Closed form submit is rejected"],
          risks: [
            { description: "A cached embed could still show the old submit button.", mitigation: "Bust the form cache when the closed flag changes." },
          ],
        },
      },
      generate: { status: "pending", logs: [] },
      verify: { status: "pending", logs: [] },
      present: { status: "pending", logs: [] },
    }),
  },
  {
    id: "run-009",
    title: "Fix fatal when deleting a form that still has entries",
    plugin: "FormFlow",
    requester: { name: "Sam Ortiz", role: "support" },
    status: "failed",
    currentStage: "verify",
    repairAttempts: 3,
    costUsd: 6.4,
    durationSec: 800,
    promptVersion: "1.2",
    rulesVersion: "0.3",
    model: "claude-sonnet-4",
    createdAt: "2026-03-05T13:00:00Z",
    spec: "Deleting a form that still has entries causes a fatal error. Admins get stuck and have to use phpMyAdmin.",
    specFields: {
      whatUserSees: "White screen after Delete form.",
      whatTheyExpect: "Form and child entries deleted cleanly, or a friendly block.",
      scenario: "Forms → delete a form that has 12 entries.",
      screenArea: "WP Admin → FormFlow → Forms",
      urgency: "critical",
    },
    stages: baseStages({
      intake: { status: "done", startedAt: "2026-03-05T13:00:00Z", durationSec: 4, logs: ["ok"] },
      clarify: { status: "done", startedAt: "2026-03-05T13:00:05Z", durationSec: 40, logs: ["ok"], clarifyThread: [], acceptanceCriteria: [] },
      plan: { status: "done", startedAt: "2026-03-05T13:00:50Z", durationSec: 40, logs: ["ok"], plan: { summary: "Cascade delete entries", filesToTouch: [], testsToAdd: [], risks: [] } },
      generate: { status: "done", startedAt: "2026-03-05T13:01:40Z", durationSec: 150, logs: ["ok"], diffs: [] },
      verify: {
        status: "failed",
        startedAt: "2026-03-05T13:04:20Z",
        durationSec: 500,
        logs: ["exhausted"],
        verifyAttempts: [
          {
            attempt: 3,
            checks: [
              { name: "PHPCS", status: "pass", findings: [] },
              { name: "PHPStan", status: "fail", findings: [{ file: "includes/Forms.php", line: 88, rule: "method.notFound", message: "Call to unknown method delete_entries()", severity: "error" }] },
              { name: "Plugin Check", status: "pass", findings: [] },
              { name: "PHPUnit", status: "fail", findings: [{ file: "tests/test-forms.php", line: 20, rule: "assertion", message: "Failed asserting orphan entries deleted", severity: "error" }] },
              { name: "Boot test", status: "pass", findings: [] },
              { name: "Security rules", status: "pass", findings: [] },
            ],
          },
        ],
      },
      present: {
        status: "done",
        startedAt: "2026-03-05T13:13:00Z",
        durationSec: 10,
        logs: ["failed banner"],
        present: {
          prTitle: "Attempt: cascade delete form entries",
          prDescription: "Failed verification after 3 repairs.",
          verificationReport: "FAIL",
          checklist: [],
          banner: "FAIL",
        },
      },
    }),
  },
  {
    id: "run-010",
    title: "Email admin when a FormFlow entry fails spam check",
    plugin: "FormFlow",
    requester: { name: "Priya Nair", role: "cto" },
    status: "passed",
    currentStage: "present",
    repairAttempts: 0,
    costUsd: 2.05,
    durationSec: 350,
    promptVersion: "1.3",
    rulesVersion: "0.4",
    model: "claude-sonnet-4",
    createdAt: "2026-03-11T09:00:00Z",
    spec: "When Akismet marks an entry as spam we silently drop it. Can we email the site admin a short notice with the form name?",
    specFields: {
      whatUserSees: "Spam entries disappear with no notice.",
      whatTheyExpect: "Admin email: form name + timestamp (no PII dump).",
      scenario: "Submit spammy entry with Akismet active.",
      screenArea: "Email notification",
      urgency: "low",
    },
    stages: baseStages({
      intake: { status: "done", startedAt: "2026-03-11T09:00:00Z", durationSec: 3, logs: ["ok"] },
      clarify: { status: "done", startedAt: "2026-03-11T09:00:04Z", durationSec: 35, logs: ["ok"], clarifyThread: [], acceptanceCriteria: [] },
      plan: { status: "done", startedAt: "2026-03-11T09:00:45Z", durationSec: 30, logs: ["ok"], plan: { summary: "Hook spam action → wp_mail", filesToTouch: [], testsToAdd: [], risks: [] } },
      generate: { status: "done", startedAt: "2026-03-11T09:01:20Z", durationSec: 90, logs: ["ok"], diffs: [] },
      verify: {
        status: "done",
        startedAt: "2026-03-11T09:03:00Z",
        durationSec: 180,
        logs: ["pass"],
        verifyAttempts: [
          {
            attempt: 1,
            checks: [
              { name: "PHPCS", status: "pass", findings: [] },
              { name: "PHPStan", status: "pass", findings: [] },
              { name: "Plugin Check", status: "pass", findings: [] },
              { name: "PHPUnit", status: "pass", findings: [] },
              { name: "Boot test", status: "pass", findings: [] },
              { name: "Security rules", status: "pass", findings: [] },
            ],
          },
        ],
      },
      present: {
        status: "done",
        startedAt: "2026-03-11T09:06:00Z",
        durationSec: 8,
        logs: ["ok"],
        present: {
          prTitle: "Notify admin when FormFlow entry fails spam check",
          prDescription: "Clean pass.",
          verificationReport: "PASS",
          checklist: [{ label: "Done", checked: true }],
          banner: "PASS",
        },
      },
    }),
  },
  {
    id: "run-011",
    title: "Remember last-used entries view in admin",
    plugin: "FormFlow",
    requester: { name: "Maya Chen", role: "support" },
    status: "merged",
    currentStage: "present",
    repairAttempts: 0,
    costUsd: 1.5,
    durationSec: 280,
    promptVersion: "1.1",
    rulesVersion: "0.3",
    model: "claude-sonnet-4",
    createdAt: "2026-02-20T15:00:00Z",
    spec: "Staff switch between list and compact view all day. Every page load resets to list. Please remember their last choice.",
    specFields: {
      whatUserSees: "Entries always open on list view.",
      whatTheyExpect: "Persist list/compact preference per user.",
      scenario: "Switch to compact → navigate away → return.",
      screenArea: "WP Admin → FormFlow → Entries",
      urgency: "low",
    },
    stages: baseStages({
      intake: { status: "done", startedAt: "2026-02-20T15:00:00Z", durationSec: 3, logs: ["ok"] },
      clarify: { status: "done", startedAt: "2026-02-20T15:00:04Z", durationSec: 20, logs: ["ok"], clarifyThread: [], acceptanceCriteria: [] },
      plan: { status: "done", startedAt: "2026-02-20T15:00:30Z", durationSec: 20, logs: ["ok"], plan: { summary: "user meta", filesToTouch: [], testsToAdd: [], risks: [] } },
      generate: { status: "done", startedAt: "2026-02-20T15:01:00Z", durationSec: 70, logs: ["ok"], diffs: [] },
      verify: {
        status: "done",
        startedAt: "2026-02-20T15:02:20Z",
        durationSec: 140,
        logs: ["pass"],
        verifyAttempts: [
          {
            attempt: 1,
            checks: [
              { name: "PHPCS", status: "pass", findings: [] },
              { name: "PHPStan", status: "pass", findings: [] },
              { name: "Plugin Check", status: "pass", findings: [] },
              { name: "PHPUnit", status: "pass", findings: [] },
              { name: "Boot test", status: "pass", findings: [] },
              { name: "Security rules", status: "pass", findings: [] },
            ],
          },
        ],
      },
      present: {
        status: "done",
        startedAt: "2026-02-20T15:04:40Z",
        durationSec: 5,
        logs: ["merged"],
        present: {
          prTitle: "Persist admin entries view preference",
          prDescription: "Merged.",
          verificationReport: "PASS",
          checklist: [],
          banner: "PASS",
        },
      },
    }),
  },
  {
    id: "run-012",
    title: "Add file-size unit toggle (MB/KB) on upload fields",
    plugin: "FormFlow",
    requester: { name: "Elena Brooks", role: "dev" },
    status: "needs_human",
    currentStage: "present",
    repairAttempts: 2,
    costUsd: 5.1,
    durationSec: 720,
    promptVersion: "1.3",
    rulesVersion: "0.4",
    model: "claude-sonnet-4",
    createdAt: "2026-03-09T12:00:00Z",
    spec: "US site owners enter upload limits in KB but the field UI assumes MB. Add a unit toggle and convert stored values carefully — we are scared of double-converting live forms.",
    specFields: {
      whatUserSees: "Labels say MB; site owners type KB values.",
      whatTheyExpect: "Toggle MB/KB; existing limits migrate once with confirmation.",
      scenario: "Open form builder → switch unit → save.",
      screenArea: "WP Admin → FormFlow → Form builder",
      urgency: "high",
    },
    stages: baseStages({
      intake: { status: "done", startedAt: "2026-03-09T12:00:00Z", durationSec: 4, logs: ["ok"] },
      clarify: { status: "done", startedAt: "2026-03-09T12:00:05Z", durationSec: 70, logs: ["ok"], clarifyThread: [], acceptanceCriteria: [] },
      plan: { status: "done", startedAt: "2026-03-09T12:01:20Z", durationSec: 50, logs: ["ok"], plan: { summary: "Unit meta + migration", filesToTouch: [], testsToAdd: [], risks: [{ description: "Double conversion", mitigation: "Needs human review of migration" }] } },
      generate: { status: "done", startedAt: "2026-03-09T12:02:20Z", durationSec: 180, logs: ["ok"], diffs: [] },
      verify: {
        status: "failed",
        startedAt: "2026-03-09T12:05:30Z",
        durationSec: 400,
        logs: ["needs human on migration"],
        verifyAttempts: [
          {
            attempt: 2,
            checks: [
              { name: "PHPCS", status: "pass", findings: [] },
              { name: "PHPStan", status: "pass", findings: [] },
              { name: "Plugin Check", status: "pass", findings: [] },
              { name: "PHPUnit", status: "fail", findings: [{ file: "tests/test-units.php", line: 33, rule: "assertion", message: "Migration converted twice in fixture", severity: "error" }] },
              { name: "Boot test", status: "pass", findings: [] },
              { name: "Security rules", status: "pass", findings: [] },
            ],
          },
        ],
      },
      present: {
        status: "done",
        startedAt: "2026-03-09T12:12:00Z",
        durationSec: 10,
        logs: ["needs_human"],
        present: {
          prTitle: "[Needs human] File-size unit toggle for upload fields",
          prDescription: "Migration edge case unresolved.",
          verificationReport: "NEEDS HUMAN",
          checklist: [],
          banner: "NEEDS HUMAN",
        },
      },
    }),
  },
  {
    id: "run-013",
    title: "Stop double-sending FormFlow confirmation emails",
    plugin: "FormFlow",
    requester: { name: "Jon Alvarez", role: "pm" },
    status: "passed",
    currentStage: "present",
    repairAttempts: 1,
    costUsd: 2.9,
    durationSec: 410,
    promptVersion: "1.3",
    rulesVersion: "0.4",
    model: "claude-sonnet-4",
    createdAt: "2026-03-13T16:45:00Z",
    spec: "Some users get two identical confirmation emails after submitting. It seems worse when they hit submit twice quickly.",
    specFields: {
      whatUserSees: "Duplicate confirmation emails.",
      whatTheyExpect: "One email per successful submission.",
      scenario: "Double-click submit on a slow connection.",
      screenArea: "Front-end form submit",
      urgency: "high",
    },
    stages: baseStages({
      intake: { status: "done", startedAt: "2026-03-13T16:45:00Z", durationSec: 3, logs: ["ok"] },
      clarify: { status: "done", startedAt: "2026-03-13T16:45:04Z", durationSec: 40, logs: ["ok"], clarifyThread: [], acceptanceCriteria: [] },
      plan: { status: "done", startedAt: "2026-03-13T16:45:50Z", durationSec: 35, logs: ["ok"], plan: { summary: "Idempotency key", filesToTouch: [], testsToAdd: [], risks: [] } },
      generate: { status: "done", startedAt: "2026-03-13T16:46:30Z", durationSec: 100, logs: ["ok"], diffs: [] },
      verify: {
        status: "done",
        startedAt: "2026-03-13T16:48:20Z",
        durationSec: 220,
        logs: ["pass after repair"],
        verifyAttempts: [
          {
            attempt: 1,
            checks: [
              { name: "PHPCS", status: "pass", findings: [] },
              { name: "PHPStan", status: "pass", findings: [] },
              { name: "Plugin Check", status: "pass", findings: [] },
              { name: "PHPUnit", status: "fail", findings: [{ file: "tests/test-submit.php", line: 50, rule: "assertion", message: "Expected 1 email, got 2", severity: "error", resolvedInAttempt: 2 }] },
              { name: "Boot test", status: "pass", findings: [] },
              { name: "Security rules", status: "pass", findings: [] },
            ],
          },
          {
            attempt: 2,
            checks: [
              { name: "PHPCS", status: "pass", findings: [] },
              { name: "PHPStan", status: "pass", findings: [] },
              { name: "Plugin Check", status: "pass", findings: [] },
              { name: "PHPUnit", status: "pass", findings: [] },
              { name: "Boot test", status: "pass", findings: [] },
              { name: "Security rules", status: "pass", findings: [] },
            ],
          },
        ],
      },
      present: {
        status: "done",
        startedAt: "2026-03-13T16:52:00Z",
        durationSec: 8,
        logs: ["ok"],
        present: {
          prTitle: "Prevent duplicate FormFlow confirmation emails",
          prDescription: "Idempotency on submit.",
          verificationReport: "PASS after 1 repair",
          checklist: [],
          banner: "PASS",
        },
      },
    }),
  },
  {
    id: "run-014",
    title: "Surface form close date on the embedded form",
    plugin: "FormFlow",
    requester: { name: "Sam Ortiz", role: "support" },
    status: "failed",
    currentStage: "generate",
    repairAttempts: 0,
    costUsd: 1.1,
    durationSec: 160,
    promptVersion: "1.3",
    rulesVersion: "0.4",
    model: "claude-sonnet-4",
    createdAt: "2026-03-14T18:00:00Z",
    spec: "Forms close at midnight but visitors only learn that after a failed submit. Show the close date somehow on the embedded form.",
    specFields: {
      whatUserSees: "Form looks open, then submit fails.",
      whatTheyExpect: "Note near the form: 'This form closes on 31 March 2026'.",
      scenario: "Open an embedded form with a close date enabled.",
      screenArea: "Front-end embedded form",
      urgency: "medium",
    },
    stages: baseStages({
      intake: { status: "done", startedAt: "2026-03-14T18:00:00Z", durationSec: 3, logs: ["ok"] },
      clarify: { status: "done", startedAt: "2026-03-14T18:00:04Z", durationSec: 30, logs: ["ok"], clarifyThread: [], acceptanceCriteria: [] },
      plan: { status: "done", startedAt: "2026-03-14T18:00:40Z", durationSec: 25, logs: ["ok"], plan: { summary: "Template notice", filesToTouch: [], testsToAdd: [], risks: [] } },
      generate: {
        status: "failed",
        startedAt: "2026-03-14T18:01:10Z",
        durationSec: 90,
        logs: ["[18:02:40] generator.error context_window for template partials"],
        diffs: [],
      },
      verify: { status: "skipped", logs: ["skipped — generate failed"] },
      present: {
        status: "done",
        startedAt: "2026-03-14T18:02:45Z",
        durationSec: 5,
        logs: ["fail"],
        present: {
          prTitle: "Close-date notice on embedded form",
          prDescription: "Generation failed before verify.",
          verificationReport: "FAIL",
          checklist: [],
          banner: "FAIL",
        },
      },
    }),
  },
  {
    id: "run-015",
    title: "Rate limit FormFlow REST form submissions",
    plugin: "FormFlow",
    requester: { name: "Priya Nair", role: "cto" },
    status: "ready",
    currentStage: "intake",
    repairAttempts: 0,
    costUsd: 0,
    durationSec: 0,
    promptVersion: "1.3",
    rulesVersion: "0.4",
    model: "claude-sonnet-4",
    createdAt: "2026-03-15T11:00:00Z",
    specId: "spec-003",
    spec: "Protect the public form submission REST endpoint from burst spam by returning 429 after too many requests from the same IP.",
    specFields: {
      whatUserSees: "Public forms can be submitted in a tight burst with no throttle.",
      whatTheyExpect:
        "After too many submissions from the same IP, the endpoint returns 429.",
      scenario: "Submit a public form more than 10 times in a minute from one IP.",
      screenArea: "REST route formflow/v1/submit",
      urgency: "high",
    },
    stages: baseStages({}),
  },
  {
    id: "run-016",
    title: "Show site time zone in form embed footer",
    plugin: "FormFlow",
    requester: { name: "Maya Chen", role: "support" },
    status: "draft",
    currentStage: "intake",
    repairAttempts: 0,
    costUsd: 0,
    durationSec: 0,
    promptVersion: "1.3",
    rulesVersion: "0.4",
    model: "claude-sonnet-4",
    createdAt: "2026-03-16T08:00:00Z",
    specId: "spec-004",
    spec: "Visitors should quickly see the site time zone under the embedded form so they know which clock the confirmation will use.",
    specFields: {
      whatUserSees: "The embedded form footer does not show the site time zone.",
      whatTheyExpect: "The embed footer prints the site time zone.",
      scenario: "Open an embedded form on the front end.",
      screenArea: "Front-end form embed footer",
      urgency: "low",
    },
    stages: baseStages({}),
  },
  {
    id: "run-017",
    title: "Truncate long form titles on the entries table",
    plugin: "FormFlow",
    requester: { name: "Elena Brooks", role: "dev" },
    status: "draft",
    currentStage: "intake",
    repairAttempts: 0,
    costUsd: 0,
    durationSec: 0,
    promptVersion: "1.3",
    rulesVersion: "0.4",
    model: "claude-sonnet-4",
    createdAt: "2026-03-16T12:00:00Z",
    specId: "spec-006",
    spec: "Long form titles should stay readable on the entries table without breaking the layout.",
    specFields: {
      whatUserSees: "Long form titles overflow the entries table.",
      whatTheyExpect: "Long titles truncate and stay readable.",
      scenario: "Open the entries table with a form whose title is longer than 48 characters.",
      screenArea: "WP Admin → FormFlow → Entries",
      urgency: "low",
    },
    stages: baseStages({}),
  },
];

export const PROMPT_CONFIGS: PromptConfig[] = [
  {
    stage: "clarifier",
    version: "1.3",
    model: "claude-sonnet-4",
    maxRepairAttempts: 0,
    updatedAt: "2026-03-01T10:00:00Z",
    body: `You are the FormFlow factory clarifier.

Given a plain-language support/PM request, ask the fewest questions needed to lock acceptance criteria.
Prefer concrete UI locations, expected vs actual behavior, and edge cases.
Never invent product policy — ask.
Output a confirmed checklist the requester can approve.`,
    history: [
      {
        version: "1.3",
        model: "claude-sonnet-4",
        maxRepairAttempts: 0,
        updatedAt: "2026-03-01T10:00:00Z",
        note: "Fewer questions; force UI location",
        body: `You are the FormFlow factory clarifier.

Given a plain-language support/PM request, ask the fewest questions needed to lock acceptance criteria.
Prefer concrete UI locations, expected vs actual behavior, and edge cases.
Never invent product policy — ask.
Output a confirmed checklist the requester can approve.`,
      },
      {
        version: "1.2",
        model: "claude-sonnet-4",
        maxRepairAttempts: 0,
        updatedAt: "2026-01-15T10:00:00Z",
        note: "Add urgency-aware questioning",
        body: `You clarify FormFlow change requests.
Ask about expected behavior, urgency, and affected screens.
Produce acceptance criteria.`,
      },
      {
        version: "1.0",
        model: "claude-sonnet-4",
        maxRepairAttempts: 0,
        updatedAt: "2025-10-01T10:00:00Z",
        note: "Initial clarifier",
        body: `Clarify the user's request until acceptance criteria are clear.`,
      },
    ],
  },
  {
    stage: "planner",
    version: "1.3",
    model: "claude-sonnet-4",
    maxRepairAttempts: 0,
    updatedAt: "2026-03-01T10:05:00Z",
    body: `You plan FormFlow code changes.
List files to touch, tests to add, and risks.
Prefer smallest diff that meets acceptance criteria.
Call out wp.org / security concerns early.`,
    history: [
      {
        version: "1.3",
        model: "claude-sonnet-4",
        maxRepairAttempts: 0,
        updatedAt: "2026-03-01T10:05:00Z",
        note: "Emphasize smallest diff",
        body: `You plan FormFlow code changes.
List files to touch, tests to add, and risks.
Prefer smallest diff that meets acceptance criteria.
Call out wp.org / security concerns early.`,
      },
      {
        version: "1.2",
        model: "claude-sonnet-4",
        maxRepairAttempts: 0,
        updatedAt: "2026-01-15T10:05:00Z",
        note: "Require risk section",
        body: `Plan the change: files, tests, risks.`,
      },
      {
        version: "1.0",
        model: "claude-sonnet-4",
        maxRepairAttempts: 0,
        updatedAt: "2025-10-01T10:05:00Z",
        note: "Initial planner",
        body: `Create an implementation plan for the FormFlow change.`,
      },
    ],
  },
  {
    stage: "generator",
    version: "1.3",
    model: "claude-sonnet-4",
    maxRepairAttempts: 0,
    updatedAt: "2026-03-01T10:10:00Z",
    body: `You generate FormFlow patches.
Follow WPCS, escape output, verify nonces, prepare SQL, check capabilities.
Include PHPUnit when behavior changes.
Update readme.txt changelog when user-facing.`,
    history: [
      {
        version: "1.3",
        model: "claude-sonnet-4",
        maxRepairAttempts: 0,
        updatedAt: "2026-03-01T10:10:00Z",
        note: "Stronger security checklist in system prompt",
        body: `You generate FormFlow patches.
Follow WPCS, escape output, verify nonces, prepare SQL, check capabilities.
Include PHPUnit when behavior changes.
Update readme.txt changelog when user-facing.`,
      },
      {
        version: "1.2",
        model: "claude-sonnet-4",
        maxRepairAttempts: 0,
        updatedAt: "2026-01-15T10:10:00Z",
        note: "Require tests for email/templates",
        body: `Generate a minimal FormFlow patch with tests for template changes.`,
      },
      {
        version: "1.0",
        model: "claude-sonnet-4",
        maxRepairAttempts: 0,
        updatedAt: "2025-10-01T10:10:00Z",
        note: "Initial generator",
        body: `Generate the code changes described in the plan.`,
      },
    ],
  },
  {
    stage: "repair",
    version: "1.3",
    model: "claude-sonnet-4",
    maxRepairAttempts: 3,
    updatedAt: "2026-03-01T10:15:00Z",
    body: `You repair FormFlow patches that failed verification.
Fix only the failing findings. Do not expand scope.
If a finding requires product/policy judgment, insert TODO(human) and stop escalating blindly.
Max repair attempts is provided by config.`,
    history: [
      {
        version: "1.3",
        model: "claude-sonnet-4",
        maxRepairAttempts: 3,
        updatedAt: "2026-03-01T10:15:00Z",
        note: "TODO(human) escape hatch",
        body: `You repair FormFlow patches that failed verification.
Fix only the failing findings. Do not expand scope.
If a finding requires product/policy judgment, insert TODO(human) and stop escalating blindly.
Max repair attempts is provided by config.`,
      },
      {
        version: "1.2",
        model: "claude-sonnet-4",
        maxRepairAttempts: 3,
        updatedAt: "2026-01-15T10:15:00Z",
        note: "Narrow fix scope",
        body: `Repair failing PHPCS/PHPStan/Plugin Check/PHPUnit findings only.`,
      },
      {
        version: "1.0",
        model: "claude-sonnet-4",
        maxRepairAttempts: 2,
        updatedAt: "2025-10-01T10:15:00Z",
        note: "Initial repair",
        body: `Fix verification failures in the generated patch.`,
      },
    ],
  },
];

export const METRICS: Metrics = {
  aggregates: {
    passRateFirstAttempt: 0.42,
    avgRepairAttempts: 1.15,
    avgCostPerPr: 3.18,
    medianSpecToPrMin: 9.5,
    reviewerEditRate: 0.28,
    securityFindingsEscapedToReview: 2,
  },
  weekly: [
    { week: "W1", passRate: 0.48, passRateFirstAttempt: 0.28, avgRepairAttempts: 1.8, avgCostPerPr: 4.2, medianSpecToPrMin: 14, reviewerEditRate: 0.45 },
    { week: "W2", passRate: 0.52, passRateFirstAttempt: 0.3, avgRepairAttempts: 1.7, avgCostPerPr: 4.0, medianSpecToPrMin: 13, reviewerEditRate: 0.42 },
    { week: "W3", passRate: 0.55, passRateFirstAttempt: 0.32, avgRepairAttempts: 1.55, avgCostPerPr: 3.8, medianSpecToPrMin: 12, reviewerEditRate: 0.4 },
    { week: "W4", passRate: 0.58, passRateFirstAttempt: 0.35, avgRepairAttempts: 1.45, avgCostPerPr: 3.6, medianSpecToPrMin: 11.5, reviewerEditRate: 0.36 },
    { week: "W5", passRate: 0.62, passRateFirstAttempt: 0.37, avgRepairAttempts: 1.35, avgCostPerPr: 3.45, medianSpecToPrMin: 11, reviewerEditRate: 0.34 },
    { week: "W6", passRate: 0.66, passRateFirstAttempt: 0.39, avgRepairAttempts: 1.25, avgCostPerPr: 3.35, medianSpecToPrMin: 10.5, reviewerEditRate: 0.32 },
    { week: "W7", passRate: 0.7, passRateFirstAttempt: 0.4, avgRepairAttempts: 1.2, avgCostPerPr: 3.25, medianSpecToPrMin: 10, reviewerEditRate: 0.3 },
    { week: "W8", passRate: 0.74, passRateFirstAttempt: 0.42, avgRepairAttempts: 1.15, avgCostPerPr: 3.18, medianSpecToPrMin: 9.5, reviewerEditRate: 0.28 },
  ],
  repairAttemptsDistribution: [
    { attempts: 0, count: 18 },
    { attempts: 1, count: 22 },
    { attempts: 2, count: 12 },
    { attempts: 3, count: 8 },
  ],
  failuresByCheck: [
    { check: "PHPCS", count: 14 },
    { check: "PHPStan", count: 11 },
    { check: "Plugin Check", count: 9 },
    { check: "PHPUnit", count: 7 },
    { check: "Boot test", count: 3 },
    { check: "Security rules", count: 16 },
  ],
  failuresByCause: [
    { cause: "spec quality", count: 12 },
    { cause: "codebase context", count: 18 },
    { cause: "missing rule", count: 9 },
    { cause: "model error", count: 7 },
  ],
  mostTriggeredRules: [
    { ruleId: "rule-escape-output", ruleName: "Escape all echoed output", triggers: 24 },
    { ruleId: "rule-nonce-verify", ruleName: "Require nonce verification on form handlers", triggers: 19 },
    { ruleId: "rule-wpdb-prepare", ruleName: "Ban unprepared $wpdb queries", triggers: 15 },
    { ruleId: "rule-cap-check", ruleName: "Require current_user_can before privileged actions", triggers: 14 },
    { ruleId: "rule-late-escaping", ruleName: "Plugin Check late escaping", triggers: 11 },
    { ruleId: "rule-sanitize-input", ruleName: "Sanitize $_GET/$_POST before use", triggers: 9 },
  ],
};

export const SPECS: Spec[] = [
  {
    id: "spec-001",
    title: "Add time zone line to form confirmation email",
    plugin: "FormFlow",
    status: "approved",
    intent:
      "Show the site time zone under the submission time in the form confirmation email so people are not confused about when they submitted.",
    scope: [
      "Form confirmation email template",
      "Site time zone option from WordPress Settings → General",
      "Plain-text and HTML email variants",
    ],
    nonGoals: [
      "Do not change admin notification or spam emails",
      "Do not add per-submitter time zone conversion",
      "Do not redesign the email layout",
    ],
    contextFiles: [
      "includes/emails/class-ff-email-form-confirmed.php",
      "templates/emails/form-confirmed.php",
      "templates/emails/plain/form-confirmed.php",
    ],
    acceptanceCriteria: [
      {
        id: "ac-001-1",
        given: "A visitor submits a form and the site time zone is Europe/Berlin",
        when: "The form confirmation email is sent",
        then: "The email includes a line “Time zone: Europe/Berlin” directly under the submission time",
        category: "happy_path",
        priority: "must",
        testCaseIds: ["tc-001-1"],
      },
      {
        id: "ac-001-2",
        given: "The site time zone option is empty or invalid",
        when: "The confirmation email is rendered",
        then: "The email falls back to “Time zone: UTC” and does not fatally error",
        category: "negative",
        priority: "must",
        testCaseIds: ["tc-001-2"],
      },
      {
        id: "ac-001-3",
        given: "A form confirmation is sent as plain text",
        when: "The submitter opens the plain-text part",
        then: "The same time zone line appears as plain text without HTML tags",
        category: "boundary",
        priority: "should",
        testCaseIds: ["tc-001-3"],
      },
      {
        id: "ac-001-4",
        given: "An unauthenticated request tries to preview the email template",
        when: "The preview endpoint is hit without manage_options",
        then: "WordPress returns a 403 and no email body is rendered",
        category: "security",
        priority: "must",
        testCaseIds: ["tc-001-4"],
      },
    ],
    testCases: [
      {
        id: "tc-001-1",
        title: "Confirmation HTML includes store TZ line",
        level: "integration",
        expectedResult: "Email body contains “Time zone: Europe/Berlin” under the time",
        lastResult: "pass",
      },
      {
        id: "tc-001-2",
        title: "Empty TZ option falls back to UTC",
        level: "unit",
        expectedResult: "Renderer outputs “Time zone: UTC” without throwing",
        lastResult: "pass",
      },
      {
        id: "tc-001-3",
        title: "Plain-text variant includes TZ line",
        level: "integration",
        expectedResult: "Plain body matches HTML content for the TZ line",
        lastResult: "pass",
      },
      {
        id: "tc-001-4",
        title: "Email preview requires manage_options",
        level: "integration",
        expectedResult: "wp_die / 403 for subscribers",
        lastResult: "pass",
      },
    ],
    openQuestions: [
      {
        id: "oq-001-1",
        question: "Should the label be localized (“Time zone” vs “Timezone”)?",
        assumption: "Use “Time zone” via a gettext string in the plugin text domain.",
        resolved: true,
      },
    ],
    runIds: ["run-001"],
    createdAt: "2026-03-13T10:00:00Z",
    updatedAt: "2026-03-14T09:20:00Z",
  },
  {
    id: "spec-002",
    title: "Fix blank license settings screen when key is empty",
    plugin: "FormFlow",
    status: "approved",
    intent:
      "The License settings tab must always render a usable form when no license key has been saved, instead of a blank admin screen.",
    scope: [
      "FormFlow → Settings → License tab",
      "Empty and whitespace-only license key handling",
      "Admin notice when the key is missing",
    ],
    nonGoals: [
      "Do not change license server API contracts",
      "Do not auto-activate trial keys",
      "Do not alter other Settings tabs",
    ],
    contextFiles: [
      "includes/admin/class-ff-settings-license.php",
      "includes/licensing/class-ff-license.php",
      "assets/js/admin-settings.js",
    ],
    acceptanceCriteria: [
      {
        id: "ac-002-1",
        given: "A fresh FormFlow install with no license option saved",
        when: "An admin opens Settings → License",
        then: "The page shows an empty key input, description text, and a Save button — not a blank screen",
        category: "happy_path",
        priority: "must",
        testCaseIds: ["tc-002-1"],
      },
      {
        id: "ac-002-2",
        given: "The license option is stored as an empty string or whitespace",
        when: "The License tab is loaded",
        then: "The input is empty and a notice says “Enter a license key to unlock updates”",
        category: "boundary",
        priority: "must",
        testCaseIds: ["tc-002-2"],
      },
      {
        id: "ac-002-3",
        given: "A subscriber visits the License settings URL directly",
        when: "The page loads",
        then: "WordPress blocks access; no license markup is printed",
        category: "security",
        priority: "must",
        testCaseIds: ["tc-002-3"],
      },
      {
        id: "ac-002-4",
        given: "License API returns an unexpected null payload",
        when: "The settings page tries to render status",
        then: "The form still renders and an admin notice explains status is unavailable",
        category: "negative",
        priority: "should",
        testCaseIds: ["tc-002-4"],
      },
    ],
    testCases: [
      {
        id: "tc-002-1",
        title: "License tab boots with missing option",
        level: "integration",
        expectedResult: "HTML contains license input and save button",
        lastResult: "pass",
      },
      {
        id: "tc-002-2",
        title: "Whitespace key treated as empty",
        level: "unit",
        expectedResult: "is_licensed() is false; notice shown",
        lastResult: "pass",
      },
      {
        id: "tc-002-3",
        title: "Capability gate on license page",
        level: "integration",
        expectedResult: "Subscriber cannot load page content",
        lastResult: "pass",
      },
      {
        id: "tc-002-4",
        title: "Null API payload does not blank the screen",
        level: "unit",
        expectedResult: "Renderer returns form + warning notice",
        lastResult: "pass",
      },
    ],
    openQuestions: [
      {
        id: "oq-002-1",
        question: "Show the notice as a dismissible admin notice or inline under the field?",
        assumption: "Inline under the field so it stays on the License tab only.",
        resolved: true,
      },
    ],
    runIds: ["run-002a", "run-002"],
    createdAt: "2026-03-11T09:00:00Z",
    updatedAt: "2026-03-12T15:00:00Z",
  },
  {
    id: "spec-003",
    title: "Rate limit FormFlow REST form submissions",
    plugin: "FormFlow",
    status: "awaiting_approval",
    intent:
      "Protect the public form submission REST endpoint from burst spam by returning 429 after too many requests from the same IP.",
    scope: [
      "REST route formflow/v1/submit",
      "Transient-based per-IP counter",
      "429 response with Retry-After header",
    ],
    nonGoals: [
      "Do not add CAPTCHA in this change",
      "Do not rate-limit authenticated admins previewing forms",
      "Do not change submission payload schema",
    ],
    contextFiles: [
      "includes/rest/class-ff-rest-submit.php",
      "includes/security/class-ff-rate-limit.php",
    ],
    acceptanceCriteria: [
      {
        id: "ac-003-1",
        given: "A visitor has submitted fewer than 10 times in the last minute from one IP",
        when: "They POST a valid submission to formflow/v1/submit",
        then: "The request succeeds with 200 or 201 as today",
        category: "happy_path",
        priority: "must",
        testCaseIds: ["tc-003-1"],
      },
      {
        id: "ac-003-2",
        given: "The same IP has already submitted 10 times in the last 60 seconds",
        when: "Another POST hits formflow/v1/submit",
        then: "The API returns HTTP 429 with a Retry-After header of 60 or less",
        category: "negative",
        priority: "must",
        testCaseIds: ["tc-003-2"],
      },
      {
        id: "ac-003-3",
        given: "An administrator with manage_options is previewing a form",
        when: "They submit more than 10 times in a minute",
        then: "Rate limiting is skipped and submissions still succeed",
        category: "boundary",
        priority: "should",
        testCaseIds: ["tc-003-3"],
      },
      {
        id: "ac-003-4",
        given: "A client sends a forged X-Forwarded-For header",
        when: "Rate limiting keys the request",
        then: "The limiter uses REMOTE_ADDR only, not the forged header",
        category: "security",
        priority: "must",
        testCaseIds: ["tc-003-4"],
      },
    ],
    testCases: [
      {
        id: "tc-003-1",
        title: "Under-limit submissions still succeed",
        level: "integration",
        expectedResult: "9 posts return success status codes",
        lastResult: "not_run",
      },
      {
        id: "tc-003-2",
        title: "11th submission returns 429",
        level: "integration",
        expectedResult: "Status 429 and Retry-After present",
        lastResult: "not_run",
      },
      {
        id: "tc-003-3",
        title: "Admins bypass rate limit",
        level: "integration",
        expectedResult: "15 admin posts succeed",
        lastResult: "not_run",
      },
      {
        id: "tc-003-4",
        title: "X-Forwarded-For ignored for keying",
        level: "unit",
        expectedResult: "Counter key equals hash of REMOTE_ADDR",
        lastResult: "not_run",
      },
    ],
    openQuestions: [
      {
        id: "oq-003-1",
        question: "Is the limit 10/minute per IP acceptable for high-traffic forms?",
        assumption: "Start at 10/minute; expose a filter for sites to raise it later.",
        resolved: true,
      },
    ],
    runIds: ["run-015"],
    createdAt: "2026-03-15T11:00:00Z",
    updatedAt: "2026-03-15T16:30:00Z",
  },
  {
    id: "spec-004",
    title: "Show site time zone in form embed footer",
    plugin: "FormFlow",
    status: "draft",
    intent:
      "Visitors should quickly see the site time zone under the embedded form so they know which clock the confirmation will use.",
    scope: [
      "Front-end form embed footer",
      "Reuse site time zone from Settings → General",
    ],
    nonGoals: [
      "Do not convert times to the visitor’s local zone",
    ],
    contextFiles: [
      "assets/js/form-embed.js",
      "templates/form/footer.php",
    ],
    acceptanceCriteria: [
      {
        id: "ac-004-1",
        given: "The form embed is rendered on a page",
        when: "The visitor views the footer",
        then: "A time zone line appears under the submit button",
        category: "happy_path",
        priority: "must",
        testCaseIds: ["tc-004-1"],
      },
      {
        id: "ac-004-2",
        given: "The embed loads with an unknown time zone string",
        when: "The footer renders",
        then: "It shows UTC and does not break the form",
        category: "boundary",
        priority: "should",
        testCaseIds: [],
      },
      {
        id: "ac-004-3",
        given: "A visitor has JavaScript disabled",
        when: "The form is shown via the noscript fallback",
        then: "The time zone still appears in the server-rendered markup",
        category: "happy_path",
        priority: "should",
        testCaseIds: ["tc-004-2"],
      },
    ],
    testCases: [
      {
        id: "tc-004-1",
        title: "Embed footer prints TZ from options",
        level: "integration",
        expectedResult: "Footer contains Time zone label and option value",
        lastResult: "not_run",
      },
      {
        id: "tc-004-2",
        title: "Noscript markup includes TZ",
        level: "unit",
        expectedResult: "PHP template outputs TZ without JS",
        lastResult: "not_run",
      },
    ],
    openQuestions: [
      {
        id: "oq-004-1",
        question: "Should the footer hide until the visitor starts filling the form?",
        assumption: "Always show the site time zone, even before any field is filled.",
        resolved: false,
      },
      {
        id: "oq-004-2",
        question: "Use abbreviation (CET) or IANA id (Europe/Berlin)?",
        assumption: "Use the IANA id to match the confirmation email.",
        resolved: false,
      },
    ],
    runIds: ["run-016"],
    createdAt: "2026-03-16T08:00:00Z",
    updatedAt: "2026-03-16T08:45:00Z",
  },
  {
    id: "spec-005",
    title: "Harden entry lookup by email against SQL injection",
    plugin: "FormFlow",
    status: "in_factory",
    intent:
      "Stop interpolating raw submitter emails into SQL when loading form entries; use $wpdb->prepare and document who may call the lookup.",
    scope: [
      "formflow_get_entries_by_email helper",
      "Admin AJAX entry search",
      "Prepared statements for email equality",
    ],
    nonGoals: [
      "Do not redesign the entries table UI",
      "Do not migrate historical entry rows",
    ],
    contextFiles: [
      "includes/entries/class-ff-entry-lookup.php",
      "includes/ajax/class-ff-entry-search.php",
    ],
    acceptanceCriteria: [
      {
        id: "ac-005-1",
        given: "An admin searches entries with a normal submitter email",
        when: "Entries are requested",
        then: "Matching entries return as before and the SQL uses $wpdb->prepare",
        category: "happy_path",
        priority: "must",
        testCaseIds: ["tc-005-1"],
      },
      {
        id: "ac-005-2",
        given: "An email contains SQL metacharacters such as quotes",
        when: "The lookup runs",
        then: "No SQL error occurs and zero or matching entries return safely",
        category: "security",
        priority: "must",
        testCaseIds: ["tc-005-2"],
      },
      {
        id: "ac-005-3",
        given: "An empty email is submitted",
        when: "The AJAX handler runs",
        then: "The handler returns an empty entries array with HTTP 200 and does not query",
        category: "boundary",
        priority: "must",
        testCaseIds: ["tc-005-3"],
      },
      {
        id: "ac-005-4",
        given: "A logged-out visitor checks submission status",
        when: "They request entries for their email",
        then: "The endpoint remains usable for public forms (nonce still required)",
        category: "happy_path",
        priority: "must",
        testCaseIds: ["tc-005-4"],
      },
      {
        id: "ac-005-5",
        given: "A request omits the entries nonce",
        when: "The AJAX action fires",
        then: "WordPress rejects the request before any SQL runs",
        category: "security",
        priority: "must",
        testCaseIds: ["tc-005-5"],
      },
    ],
    testCases: [
      {
        id: "tc-005-1",
        title: "Prepared query returns expected entries",
        level: "integration",
        expectedResult: "Entries match fixture for ada@example.com",
        lastResult: "pass",
      },
      {
        id: "tc-005-2",
        title: "Metacharacters do not break SQL",
        level: "integration",
        expectedResult: "No DB error; empty or safe result set",
        lastResult: "pass",
      },
      {
        id: "tc-005-3",
        title: "Empty email short-circuits",
        level: "unit",
        expectedResult: "No $wpdb call; empty array",
        lastResult: "fail",
      },
      {
        id: "tc-005-4",
        title: "Public form can fetch status with nonce",
        level: "integration",
        expectedResult: "200 with entries payload",
        lastResult: "pass",
      },
      {
        id: "tc-005-5",
        title: "Missing nonce is rejected",
        level: "integration",
        expectedResult: "check_ajax_referer fails before lookup",
        lastResult: "pass",
      },
    ],
    openQuestions: [
      {
        id: "oq-005-1",
        question: "Should logged-in users without the entries nonce still get results?",
        assumption: "No — require the same entries nonce for everyone.",
        resolved: false,
      },
    ],
    runIds: ["run-003a", "run-003"],
    createdAt: "2026-03-09T14:00:00Z",
    updatedAt: "2026-03-10T17:00:00Z",
  },
  {
    id: "spec-006",
    title: "Truncate long form titles on the entries table",
    plugin: "FormFlow",
    status: "draft",
    intent:
      "Long form titles should stay readable on the entries table without breaking the layout.",
    scope: [
      "Admin entries table form-title markup",
    ],
    nonGoals: [],
    contextFiles: [
      "templates/admin/entries-row.php",
      "assets/css/admin-entries.css",
    ],
    acceptanceCriteria: [
      {
        id: "ac-006-1",
        given: "A form title is longer than 48 characters",
        when: "The entries table shows form names",
        then: "The visible title truncates with an ellipsis and the full name is in the title attribute",
        category: "happy_path",
        priority: "must",
        testCaseIds: ["tc-006-1"],
      },
      {
        id: "ac-006-2",
        given: "A form title is 48 characters or fewer",
        when: "The entries table shows form names",
        then: "The full title is shown without ellipsis",
        category: "boundary",
        priority: "must",
        testCaseIds: [],
      },
      {
        id: "ac-006-3",
        given: "A form title contains HTML-like characters",
        when: "The title is rendered",
        then: "Output is escaped with esc_html so tags are not executed",
        category: "security",
        priority: "must",
        testCaseIds: ["tc-006-2"],
      },
    ],
    testCases: [
      {
        id: "tc-006-1",
        title: "Long label truncated with title tooltip",
        level: "unit",
        expectedResult: "Truncated string + title equals original",
        lastResult: "not_run",
      },
      {
        id: "tc-006-2",
        title: "Label HTML is escaped",
        level: "unit",
        expectedResult: "Script tags appear as text entities",
        lastResult: "not_run",
      },
    ],
    openQuestions: [
      {
        id: "oq-006-1",
        question: "Truncate at 48 characters or by CSS max-width only?",
        assumption: "Truncate in PHP at 48 chars for email/PDF parity; CSS as a backup.",
        resolved: false,
      },
    ],
    runIds: ["run-017"],
    createdAt: "2026-03-16T12:00:00Z",
    updatedAt: "2026-03-16T12:20:00Z",
  },
];

export const APP_VERSIONS = {
  rules: "0.4",
  prompts: "1.3",
};
