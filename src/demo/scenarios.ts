import type { DemoGroup, Scenario } from "./types";

/**
 * Demos shipped with the plugin.
 *
 * `match` binds a demo to a page so the run-this-page shortcut can start it
 * without the menu; `default: true` breaks the tie when a page has several.
 * `at` is where the demo opens — it may use {{facilityId}} / {{orgId}}, and
 * {{n}} anywhere gives each run its own suffix so create-flows can repeat.
 */
export const SCENARIOS: Scenario[] = [
  {
    id: "login",
    name: "Staff login",
    description: "Sign in to CARE as a staff member.",
    group: "landing",
    match: ["/login"],
    default: true,
    signOut: true,
    steps: [
      { type: { role: "textbox", name: "username", text: "admin" } },
      { type: { label: "password", text: "admin" } },
      { click: { role: "button", name: "login" } },
      { waitFor: { heading: "Hey", timeout: 20000 } },
    ],
  },

  {
    id: "tour",
    name: "Facilities Page",
    description: "Move through the Facilities dashboard tabs and header actions.",
    group: "facilitypage",
    match: ["/"],
    at: "/",
    default: true,
    steps: [
      // --- the dashboard sections. CARE only renders a tab when it has
      //     something in it, so which ones exist depends on the signed-in user.
      { click: { role: "tab", name: "Responsibilities" }, wait: 1200, optional: true },
      { click: { role: "tab", name: "Governance" }, wait: 1200, optional: true },

      // --- the header three-dot menu (quick glance) ---
      { click: { css: 'button[aria-haspopup="menu"]' }, wait: 500 },
      { hover: { role: "menuitem", name: "Edit Profile" }, wait: 0 },
      { hover: { role: "menuitem", name: "Sign out" }, wait: 0 },
      { press: "Escape" },

      // --- admin dashboard (hover only), which only superusers are offered ---
      { hover: { role: "link", name: "Admin Dashboard" }, optional: true },

      // --- back to Facilities ---
      { click: { role: "tab", name: "Facilities" }, wait: 1200, optional: true },
    ],
  },

  {
    id: "settings-general",
    name: "Facility Navigation and Setup",
    description: "Tour the left nav end to end, then edit the facility's details.",
    group: "facility",
    match: ["/facility/*/settings/general"],
    at: "/facility/{{facilityId}}/settings/general",
    navBase: "/facility/{{facilityId}}/overview",
    navLen: 13,
    default: true,
    steps: [
      // open, then close, then open the left nav again
      { ensureSidebar: "expanded", wait: 700 },
      { ensureSidebar: "collapsed", wait: 1000 },
      { ensureSidebar: "expanded", wait: 1000 },

      // walk the main menu top to bottom, ending at General settings
      { click: { css: '[data-sidebar="sidebar"] a[href$="/overview"]' }, wait: 1400 },
      { click: { css: '[data-sidebar="sidebar"] a[href$="/appointments"]' }, wait: 1400 },
      { click: { css: '[data-sidebar="sidebar"] a[href$="/queues"]' }, wait: 1400 },
      { ensureNavGroup: "Patients", wait: 900 },
      { click: { css: '[data-sidebar="sidebar"] a[href$="/services"]' }, wait: 1400 },
      { click: { css: '[data-sidebar="sidebar"] a[href$="/resource"]' }, wait: 1400 },
      { click: { css: '[data-sidebar="sidebar"] a[href$="/users"]' }, wait: 1400 },
      { ensureNavGroup: "Billing", wait: 900 },
      { ensureNavGroup: "Settings", wait: 900 },
      { click: { css: '[data-sidebar="sidebar"] a[href*="/settings/general"]' }, wait: 1800 },

      // in General settings: open Configurations, then edit the facility
      { click: { role: "button", name: "Configurations" }, wait: 1200 },
      { click: { role: "button", name: "Edit Facility Details" }, wait: 1800 },
      { waitFor: { heading: "Edit Facility", timeout: 12000 } },
      {
        type: {
          css: 'textarea[name="description"]',
          text: "A modern multi-speciality facility offering comprehensive inpatient and outpatient care.",
        },
        wait: 800,
      },
      { click: { role: "button", name: "Update Facility" }, wait: 3000 },
    ],
  },

  {
    id: "departments",
    name: "Departments & teams",
    description: "Create a department, then a team inside it.",
    group: "facility",
    match: ["/facility/*/settings/departments"],
    at: "/facility/{{facilityId}}/settings/departments",
    navBase: "/facility/{{facilityId}}/overview",
    navLen: 3,
    default: true,
    steps: [
      // --- get there through the left nav ---
      { ensureSidebar: "expanded" },
      { ensureNavGroup: "Settings", wait: 700 },
      { click: { css: '[data-sidebar="sidebar"] a[href*="/settings/departments"]' }, wait: 1400 },

      { hover: { placeholder: "Search by department/team name" } },
      { click: { role: "button", name: "Add Department/Team" }, wait: 1600 },
      { type: { placeholder: "Enter department/team name", text: "Cardiology {{suffix}}" } },
      { click: { label: "Type" }, wait: 700 },
      { click: { role: "option", name: "Department" }, wait: 500 },
      { type: { placeholder: "Enter department/team description", text: "Cardiac care unit" } },
      { click: { role: "button", name: "Create Organization" }, wait: 2800 },
      { waitFor: { text: "Cardiology {{suffix}}", timeout: 15000 } },

      // --- a team inside that department ---
      { click: { text: "Cardiology {{suffix}}" }, wait: 2400 },
      { click: { role: "button", name: "Add Department/Team" }, wait: 1600 },
      { type: { placeholder: "Enter department/team name", text: "Cardiology {{suffix}} Unit {{digit}}" } },
      { click: { label: "Type" }, wait: 700 },
      { click: { role: "option", name: "Team" }, wait: 500 },
      { click: { role: "button", name: "Create Organization" }, wait: 2800 },
      { waitFor: { text: "Cardiology {{suffix}} Unit {{digit}}", timeout: 15000 } },
    ],
  },

  {
    id: "locations",
    name: "Locations & beds",
    description: "Create a ward, then a room inside it.",
    group: "facility",
    match: ["/facility/*/settings/locations"],
    at: "/facility/{{facilityId}}/settings/locations",
    navBase: "/facility/{{facilityId}}/overview",
    navLen: 3,
    default: true,
    steps: [
      // --- get there through the left nav ---
      { ensureSidebar: "expanded" },
      { ensureNavGroup: "Settings", wait: 700 },
      { click: { css: '[data-sidebar="sidebar"] a[href*="/settings/locations"]' }, wait: 1400 },

      { hover: { placeholder: "Search by name" } },
      { click: { role: "button", name: "Add Location" }, wait: 1600 },
      { type: { css: 'input[name="name"]', text: "Ward {{locSuffix}}" } },
      { click: { label: "Location Form" }, wait: 1400 },
      { click: { role: "option", name: "Ward" }, wait: 600 },
      { type: { placeholder: "Description", text: "General ward" } },
      { click: { role: "button", name: "Create" }, wait: 2800 },

      // --- a room inside the ward. The list is paged and a new location can
      //     land past the end of it, so the ward is searched for by name.
      { type: { placeholder: "Search by name", text: "Ward {{locSuffix}}" }, wait: 3000 },
      { click: { text: "Ward {{locSuffix}}" }, wait: 2400 },
      { click: { role: "button", name: "Add Location" }, wait: 1600 },
      { type: { css: 'input[name="name"]', text: "Room {{locSuffix}}" } },
      { click: { label: "Location Form" }, wait: 1400 },
      { click: { role: "option", name: "Room" }, wait: 600 },
      { click: { role: "button", name: "Create" }, wait: 2800 },

      // --- 10 beds inside the room ---
      { type: { placeholder: "Search by name", text: "Room {{locSuffix}}" }, wait: 3000, optional: true },
      { click: { text: "Room {{locSuffix}}" }, wait: 2400 },
      { click: { role: "button", name: "Add Location" }, wait: 1600 },
      { click: { label: "Location Form" }, wait: 1400 },
      { click: { role: "option", name: "Bed" }, wait: 600 },
      { type: { css: 'input[name="name"]', text: "Bed {{locSuffix}}" } },
      { click: { text: "Create Multiple Beds" }, wait: 600 },
      { click: { label: "Number of beds" }, wait: 700 },
      { click: { role: "option", name: "10 Beds" }, wait: 500 },
      { click: { role: "button", name: "Create" }, wait: 3500 },
      { type: { placeholder: "Search by name", text: "Bed {{locSuffix}}" }, wait: 3000, optional: true },
      { waitFor: { text: "Bed {{locSuffix}}", timeout: 15000 } },
    ],
  },

  {
    id: "register-patient",
    name: "Register a patient",
    description: "Manual registration from the patient search screen.",
    group: "facility",
    match: ["/facility/*/patients", "/facility/*/patient/create"],
    at: "/facility/{{facilityId}}/patient/create",
    navBase: "/facility/{{facilityId}}/overview",
    navLen: 5,
    default: true,
    steps: [
      // --- get there through the left nav ---
      { ensureSidebar: "expanded" },
      { ensureNavGroup: "Patients", wait: 700 },
      { click: { css: '[data-sidebar="sidebar"] a[href$="/patients"]' }, wait: 1800 },
      { hover: { placeholder: "Search by Patient Phone Number" } },
      { click: { role: "button", name: "Add New Patient" }, wait: 2400 },

      // --- who the patient is ---
      { type: { css: 'input[name="name"]', text: "{{fullName}}" } },
      // Phone numbers are unique per patient; each run gets a fresh random one.
      { type: { css: 'input[name="phone_number"]', text: "{{phone}}" } },
      { click: { text: "Female" }, wait: 700 },
      { type: { placeholder: "DD", text: "14" } },
      { type: { placeholder: "MM", text: "03" } },
      { type: { placeholder: "YYYY", text: "1992" } },
      { click: { role: "button", name: "Select Blood Group" }, wait: 900 },
      { click: { role: "option", name: "O+" }, wait: 800 },

      // --- where they live ---
      { type: { css: 'textarea[name="address"]', text: "{{address}}" } },
      { type: { css: 'input[name="pincode"]', text: "682001" } },
      // Geo organization is required, and it is a chain: state, then district.
      { click: { role: "button", name: "Select..." }, wait: 1300 },
      { click: { role: "option", name: "Kerala" }, wait: 1500 },
      { click: { role: "button", name: "Select..." }, wait: 1300 },
      { click: { role: "option", name: "Ernakulam" }, wait: 1500 },

      { scroll: "bottom" },
      { click: { role: "button", name: "Register Patient" }, wait: 4000 },
      { waitFor: { text: "{{fullName}}", timeout: 20000 } },
    ],
  },

  {
    id: "patient-home",
    name: "Patient home",
    description: "Finding a patient, then a tour of their home screen.",
    group: "facility",
    match: ["/facility/*/patients/home"],
    navBase: "/facility/{{facilityId}}/overview",
    steps: [
      // --- get there through the left nav, then open the patient ---
      { ensureSidebar: "expanded" },
      { ensureNavGroup: "Patients", wait: 700 },
      { click: { css: '[data-sidebar="sidebar"] a[href$="/patients"]' }, wait: 1800 },
      { type: { css: 'input[type="tel"]', text: "9000000001" }, wait: 2600 },
      { click: { css: "tbody tr" }, wait: 1800 },
      // Verification is only asked for when the patient isn't already reachable
      // from this facility, so both steps step aside when the screen doesn't show.
      { type: { placeholder: "Year of Birth", text: "1990" }, optional: true },
      { click: { role: "button", name: "Verify" }, wait: 3500, optional: true },

      // --- the patient home screen ---
      // The name is whatever the facility seeded, so the hover card is opened by
      // its trigger — the only popover on the screen — rather than by patient name.
      { click: { css: 'button[aria-haspopup="dialog"]' }, wait: 1200 },
      { press: "Escape", wait: 800 },
      { hover: { role: "button", name: "Create Encounter" }, optional: true },
      { hover: { role: "button", name: "Schedule Appointment" } },
      // Accounts is a link through to billing, not a button.
      { hover: { role: "link", name: "Accounts" } },
      { click: { role: "button", name: "Encounters" }, wait: 1200 },
      { click: { role: "button", name: "Appointments" }, wait: 1200 },
      { click: { role: "button", name: "Upcoming" }, wait: 1000 },
      { click: { role: "button", name: "Past" }, wait: 1000 },
      { click: { role: "button", name: "Cancelled" }, wait: 1000 },
      { click: { role: "button", name: "Encounters" }, wait: 1200 },

      // --- tags, last. The trigger reads "Add Tags" until the patient has one
      //     and "Manage Tags" after, so it is matched on the word they share.
      { click: { role: "button", name: "Tags" }, wait: 1800 },
      { branch: { whenFound: { css: '[role="menu"] span', name: "VIP", exact: true }, else: "any-tag" } },
      { click: { css: '[role="menu"] span', name: "VIP", exact: true }, wait: 1400 },
      { jump: "done" },

      // No VIP on this facility — assign whichever tag it does have. Rows in the
      // picker are checkboxes, so this ticks the first one on offer.
      { label: "any-tag" },
      { click: { css: '[role="menu"] [role="checkbox"]', nth: 0 }, wait: 1400, optional: true },

      { label: "done" },
    ],
  },

  {
    id: "encounter",
    name: "Ambulatory encounter",
    description: "Start an outpatient encounter and fill the consultation form.",
    group: "facility",
    match: ["/facility/*/patient/*/encounter/*"],
    navBase: "/facility/{{facilityId}}/overview",
    steps: [
      // --- get there through the left nav, then open the patient ---
      { ensureSidebar: "expanded" },
      { ensureNavGroup: "Patients", wait: 700 },
      { click: { css: '[data-sidebar="sidebar"] a[href$="/patients"]' }, wait: 1800 },
      { type: { css: 'input[type="tel"]', text: "9000000001" }, wait: 2600 },
      { click: { css: "tbody tr" }, wait: 1800 },
      // Only asked for when the patient isn't already reachable from here.
      { type: { placeholder: "Year of Birth", text: "1990" }, optional: true },
      { click: { role: "button", name: "Verify" }, wait: 3500, optional: true },

      // --- start the encounter ---
      { click: { role: "button", name: "Create Encounter" }, wait: 2400 },

      // Backdate it five days, so the encounter lands in the patient's history
      // rather than on top of today. The picker's trigger sits next to the time
      // field, and each day cell carries its own date as `data-day`.
      { click: { css: 'div:has(> input[type="time"]) > button' }, wait: 1400 },
      // The calendar opens on the current month; five days back can fall into
      // the previous one and off the grid, so step back when it isn't shown.
      { branch: { whenFound: { css: '[data-day="{{daysAgo:5}}"] button' }, else: "back-a-month" } },
      { jump: "pick-day" },
      { label: "back-a-month" },
      { click: { role: "button", name: "Go to the Previous Month" }, wait: 1000 },
      { label: "pick-day" },
      { click: { css: '[data-day="{{daysAgo:5}}"] button' }, wait: 1200 },

      { click: { role: "button", name: "Ambulatory" }, wait: 1200 },
      { click: { role: "button", name: "Select Department" }, wait: 1600 },
      { click: { role: "option", nth: 0 }, wait: 1600 },
      { click: { css: '[role="dialog"] button', name: "Create Encounter" }, wait: 5000 },

      // --- fill the consultation form ---
      { click: { role: "button", name: "Forms" }, wait: 2400 },
      // The questionnaire has to be attached to the facility for this half to
      // run at all; without it the demo ends on the encounter it just opened.
      { branch: { whenFound: { text: "OP Consultation Form" }, else: "no-form" } },
      { click: { text: "OP Consultation Form" }, wait: 4000 },
      // Questionnaire fields carry no name/placeholder, so target them by position
      // and fill them before the diagnosis search adds another text input.
      { type: { css: "textarea", text: "Fever and body ache for three days." } },
      { type: { css: 'input[type="text"]', text: "Rest, fluids, paracetamol as needed." } },
      { click: { role: "button", name: "Add Diagnosis" }, wait: 1400 },
      { type: { placeholder: "Add Diagnosis", text: "fever" }, wait: 3200 },
      { click: { role: "option", name: "Fever", exact: true }, wait: 1800 },
      // The boolean's "No" option — matched by its label, since a plain text
      // match on "No" would also hit "Notes".
      { click: { css: 'label[for="false"]' }, wait: 800 },
      { scroll: "bottom" },
      { click: { role: "button", name: "Submit" }, wait: 5000 },
      { jump: "end" },

      { label: "no-form" },
      { press: "Escape", wait: 800 },

      { label: "end" },
    ],
  },

  {
    id: "pharmacy",
    name: "Pharmacy",
    description: "Open the pharmacy's prescription queue, then bill, invoice, take payment and complete a dispense.",
    group: "facility",
    match: [
      "/facility/*/services",
      "/facility/*/services/*/locations",
      "/facility/*/locations/*/medication_requests",
    ],
    at: "/facility/{{facilityId}}/services",
    navBase: "/facility/{{facilityId}}/overview",
    navLen: 2,
    default: true,
    steps: [
      // --- Left nav → Services ---
      { ensureSidebar: "expanded" },
      { click: { css: '[data-sidebar="sidebar"] a[href$="/services"]' }, wait: 2400 },

      // --- Open the Pharmacy service ---
      { hover: { css: 'a[href*="/services/"]', name: "Pharmacy" }, wait: 600 },
      { click: { css: 'a[href*="/services/"]', name: "Pharmacy" }, wait: 3000 },

      // --- Open the Pharmacy location ---
      { click: { css: 'a[href*="/locations/"]', name: "Pharmacy" }, wait: 2500 },

      // The location link lands on the queue itself in current CARE; older
      // builds stop at the location's card, one click short of it.
      { branch: { whenFound: { role: "tab", name: "Completed" }, else: "open-queue" } },
      { jump: "queue" },
      { label: "open-queue" },
      { hover: { role: "button", name: "View Prescriptions" }, wait: 600 },
      { click: { role: "button", name: "View Prescriptions" }, wait: 1600 },

      // --- Glance at the queue filters ---
      { label: "queue" },
      { hover: { role: "button", name: "Active" }, wait: 500 },
      { hover: { role: "button", name: "Completed" }, wait: 500 },
      { hover: { role: "button", name: "Cancelled" }, wait: 500 },

      // --- Open the first prescription. Nothing to dispense on a facility with
      //     an empty queue, so the demo bows out there rather than flailing.
      { branch: { whenFound: { role: "button", name: "See Prescription" }, else: "end" } },
      { click: { role: "button", name: "See Prescription", nth: 0 }, wait: 2000 },

      // --- Review the medication, then bill it ---
      { hover: { css: "tbody tr", nth: 0 }, wait: 700 },
      { click: { role: "button", name: "Bill Medication" }, wait: 1600 },

      // --- Review lot & quantity, then bill ---
      { hover: { css: 'input[type="number"]', nth: 0 }, wait: 900 },
      { click: { role: "button", name: "Bill Selected" }, wait: 4500 },

      // --- Issue the invoice ---
      { hover: { role: "button", name: "Issue Invoice" }, wait: 600 },
      { click: { role: "button", name: "Issue Invoice" }, wait: 2400 },

      // --- Collect payment: cash at reception ---
      { click: { role: "button", name: "Collect Payment" }, wait: 1400 },
      { click: { role: "button", name: "Cash" }, wait: 800 },
      { click: { role: "button", name: "Update Location" }, wait: 1200 },
      { click: { role: "option", name: "Reception" }, wait: 1000 },
      { click: { role: "button", name: "Record Payment" }, wait: 2800 },

      { label: "end" },
    ],
  },

  {
    id: "lab",
    name: "Lab",
    description:
      "Work a lab request end to end: read what has to be collected, collect and process the specimen, then report, approve and complete it.",
    group: "facility",
    match: [
      "/facility/*/services",
      "/facility/*/services/*/locations",
      "/facility/*/locations/*/service_requests",
      "/facility/*/locations/*/service_requests/*",
      "/facility/*/service_requests/*",
    ],
    at: "/facility/{{facilityId}}/services",
    navBase: "/facility/{{facilityId}}/overview",
    navLen: 2,
    default: true,
    steps: [
      // --- Left nav -> Services ---
      { ensureSidebar: "expanded" },
      { click: { css: '[data-sidebar="sidebar"] a[href$="/services"]' }, wait: 2400 },

      // --- Into the lab, then the queue its location works from. Matched on
      //     "Lab" so it finds the service whether it is seeded as "Laboratory"
      //     or "Pathology Lab", and likewise for the location.
      { hover: { css: 'a[href*="/services/"]', name: "Lab" }, wait: 600 },
      { click: { css: 'a[href*="/services/"]', name: "Lab" }, wait: 3000 },
      { click: { css: 'a[href*="/locations/"]', name: "Lab" }, wait: 2500 },
      // The location link lands on the queue itself in current CARE; older
      // builds stop at the location's card, one click short of it.
      { branch: { whenFound: { role: "tab", name: "On Hold" }, else: "open-queue" } },
      { jump: "worklist" },
      { label: "open-queue" },
      { click: { role: "button", name: "See Details" }, wait: 2200 },

      // --- One worklist, sliced by status ---
      { label: "worklist" },
      { hover: { role: "heading", name: "Service Requests" } },
      { click: { role: "tab", name: "On Hold" }, wait: 1400 },
      { click: { role: "tab", name: "Completed" }, wait: 1400 },
      { click: { role: "tab", name: "Active" }, wait: 1600 },

      // --- Narrow to one patient, then open their request. A facility with no
      //     lab requests has nothing to filter by, and nothing to work on.
      { click: { role: "button", name: "Filter by Identifier" }, wait: 1200 },
      { branch: { whenFound: { role: "option" }, else: "end" } },
      { click: { role: "option", nth: 0 }, wait: 1600 },
      { click: { role: "button", name: "See Details" }, wait: 2600 },

      // --- How far the request has got, and what it still needs ---
      { hover: { role: "heading", name: "Workflow Progress" }, wait: 1000 },
      { scroll: { role: "heading", name: "Specimens" }, wait: 600 },

      // --- The requirements, read before anything is drawn ---
      { click: { role: "button", name: "Specimen Collection Instructions" }, wait: 1800 },
      { scroll: "bottom", wait: 1200 },
      { click: { role: "button", name: "Specimen Collection Instructions" }, wait: 1200 },

      // --- Collect it ---
      { click: { role: "button", name: "Collect Specimen" }, wait: 2600 },
      { waitFor: { text: "Sample Identification", timeout: 15000 } },
      // Two ways to identify a sample; this demo keeps the generated QR code.
      { hover: { role: "tab", name: "Scan Existing" }, wait: 800 },
      { hover: { role: "tab", name: "Generate QR Code" }, wait: 1200 },
      // The form opens with the collection time already stamped, so show it
      // rather than retype it.
      { hover: { css: 'input[type="datetime-local"]' }, wait: 900 },
      { type: { placeholder: "Value", exact: true, text: "5" } },
      // A quantity without a unit fails validation, but the container's capacity
      // unit pre-fills the dropdown whenever the specimen definition carries one
      // — so only pick a unit when the placeholder is still showing.
      { branch: { whenFound: { role: "combobox", name: "Unit", exact: true }, else: "body-site" } },
      { click: { role: "combobox", name: "Unit", exact: true }, wait: 900 },
      { click: { role: "option", name: "milliliter" }, wait: 900 },

      { label: "body-site" },
      { click: { role: "combobox", name: "Select Body Site" }, wait: 1600 },
      { click: { role: "option", nth: 0 }, wait: 1400 },
      { click: { role: "combobox", name: "Select Status" }, wait: 1600 },
      { click: { role: "option", nth: 0 }, wait: 1400 },
      { type: { placeholder: "Duration value", text: "8" } },
      {
        type: {
          placeholder: "Type your Notes",
          text: "Fasting sample, drawn from the left antecubital vein.",
        },
      },
      { click: { css: 'button[type="submit"]', name: "Collect" }, wait: 3500 },
      { waitFor: { text: "Collected specimen", timeout: 20000 } },

      // --- The card folds up once collected; open it to read back what was saved ---
      { click: { text: "Collected specimen" }, wait: 1800 },
      // "Specimen Collection" is a prefix of "Specimen Collection Instructions",
      // so this accordion is picked out by its collected badge instead.
      { click: { role: "button", name: "1/1 Collected" }, wait: 1600 },
      { scroll: "bottom", wait: 1200 },

      // --- Log how the lab handled the sample. The step picker disappears once a
      //     report exists, so skip the block on an already-reported request.
      { branch: { whenFound: { role: "combobox", name: "Select processing step" }, else: "report" } },
      { click: { role: "combobox", name: "Select processing step" }, wait: 1400 },
      { click: { role: "option", nth: 0 }, wait: 1800 },
      { waitFor: { selector: '[role="dialog"]', timeout: 12000 } },
      {
        type: {
          placeholder: "Enter the specimen processing step details",
          text: "Centrifuged at 3000 rpm for 10 minutes; serum separated.",
        },
      },
      { click: { css: '[role="dialog"] button', name: "Add" }, wait: 2800 },

      // --- The sample is worked; the labels that follow it round the lab ---
      { label: "report" },
      { scroll: "top", wait: 1000 },
      { hover: { role: "button", name: "Print All QR Codes" }, wait: 1400 },

      // --- Report the result ---
      { click: { role: "button", name: "Create Report" }, wait: 2200 },
      { type: { placeholder: "Result value", text: "4.2" } },
      { type: { placeholder: "Enter conclusion", text: "Results within normal range." } },
      { click: { role: "button", name: "Save Results" }, wait: 2400 },
      { click: { role: "button", name: "Approve Results" }, wait: 1400 },
      { click: { role: "button", name: "Approve" }, wait: 2800 },

      // --- Read it back, print it, then close the request out ---
      { click: { role: "button", name: "View Report" }, wait: 2000 },
      { click: { role: "button", name: "Print" }, wait: 1800 },
      { click: { role: "button", name: "Print" }, wait: 1000 },
      { click: { role: "button", name: "Back" }, wait: 1500 },
      { click: { role: "button", name: "Mark as Complete" }, wait: 1200 },
      { type: { placeholder: "Enter note", text: "Lab work completed successfully." } },
      { click: { role: "button", name: "Save & Complete" }, wait: 3000 },

      { label: "end" },
    ],
  },

  {
    id: "billing",
    name: "Billing",
    description: "Full billing flow: account → charge items → invoice → payment → balanced.",
    group: "facility",
    match: ["/facility/*/billing/account", "/facility/*/billing/account/*"],
    at: "/facility/{{facilityId}}/billing/account",
    navBase: "/facility/{{facilityId}}/overview",
    navLen: 3,
    steps: [
      // --- left nav → Billing → Accounts ---
      { ensureSidebar: "expanded" },
      { ensureNavGroup: "Billing", wait: 700 },
      { click: { css: '[data-sidebar="sidebar"] a[href$="/billing/account"]' }, wait: 2600 },

      // --- find the patient's account ---
      { hover: { role: "button", name: "Filter by Identifier" }, wait: 600 },
      { click: { role: "button", name: "Go to account" }, wait: 3500 },

      // --- Charge Items tab ---
      { click: { role: "tab", name: "Charge Items" }, wait: 2600 },
      { waitFor: { selector: "tbody tr", timeout: 20000 } },
      { hover: { css: "tbody tr" }, wait: 600 },

      // --- Create Invoice (navigates to invoice creation page) ---
      { click: { role: "button", name: "Create Invoice" }, wait: 2000 },

      // --- Confirm pending items if present, then submit ---
      { click: { role: "button", name: "Confirm" }, wait: 600, optional: true },
      { click: { role: "button", name: "Create Invoice" }, wait: 3500 },

      // --- Issue Invoice. Every charge item on the account may already be
      //     invoiced, in which case there is no new invoice to carry on with.
      { branch: { whenFound: { role: "button", name: "Issue Invoice" }, else: "end" } },
      { click: { role: "button", name: "Issue Invoice" }, wait: 2400 },

      // --- Record payment (first time) ---
      { click: { role: "button", name: "Record Payment" }, wait: 1400 },
      { click: { role: "button", name: "Record Payment" }, wait: 2800 },

      // --- Update Location ---
      { click: { role: "button", name: "Update Location" }, wait: 1400 },
      { press: "Escape", wait: 600 },

      // --- Record payment (second time) ---
      { click: { role: "button", name: "Record Payment" }, wait: 1400 },
      { click: { role: "button", name: "Record Payment" }, wait: 2800 },

      // --- Mark as balanced → Confirm dialog ---
      { click: { role: "button", name: "Mark as balanced" }, wait: 1400 },
      { click: { role: "button", name: "Confirm" }, wait: 2800 },

      { label: "end" },
    ],
  },

  {
    id: "create-doctor",
    name: "Create a doctor",
    description: "Add a fully filled-in doctor from inside a department.",
    group: "facility",
    match: ["/facility/*/settings/departments/*/users"],
    at: "/facility/{{facilityId}}/settings/departments",
    navBase: "/facility/{{facilityId}}/overview",
    navLen: 3,
    steps: [
      // --- get there through the left nav ---
      { ensureSidebar: "expanded" },
      { ensureNavGroup: "Settings", wait: 700 },
      { click: { css: '[data-sidebar="sidebar"] a[href*="/settings/departments"]' }, wait: 1400 },

      // --- into a department, then its Users tab ---
      { hover: { placeholder: "Search by department/team name" } },
      { click: { css: "tbody tr" }, wait: 2600 },
      { click: { role: "button", name: "Users" }, wait: 2600 },
      { click: { role: "button", name: "Add User" }, wait: 2400 },

      // --- who they are ---
      { click: { role: "button", name: "Select or type" }, wait: 900 },
      { click: { role: "option", name: "Dr." }, wait: 800 },
      { type: { css: 'input[name="first_name"]', text: "{{firstName}}" } },
      { type: { css: 'input[name="last_name"]', text: "{{lastName}}" } },
      { type: { css: 'input[name="suffix"]', text: "MD" } },

      // --- credentials ---
      { type: { css: 'input[name="username"]', text: "dr-{{firstName}}-{{n}}" } },
      { type: { css: 'input[name="email"]', text: "{{email}}" } },
      { type: { css: 'input[name="password"]', text: "Ohcn@123" } },
      { type: { css: 'input[name="c_password"]', text: "Ohcn@123" } },
      // Phone numbers must be unique per user; each run gets a fresh random one.
      { type: { css: 'input[name="phone_number"]', text: "{{phone}}" } },
      { click: { role: "button", name: "Select gender" }, wait: 900 },
      { click: { role: "option", name: "Female" }, wait: 800 },

      // --- what makes them a doctor. The list is the instance's role
      //     organizations; not every seed has one called "Doctor".
      { click: { role: "button", name: "Select organization" }, wait: 900 },
      { branch: { whenFound: { role: "option", name: "Doctor" }, else: "any-role" } },
      { click: { role: "option", name: "Doctor" }, wait: 900 },
      { jump: "designation" },
      { label: "any-role" },
      { click: { role: "option", nth: 0 }, wait: 900 },

      { label: "designation" },
      { click: { role: "button", name: "Select designation" }, wait: 900 },
      { click: { role: "option", name: "Member" }, wait: 900 },

      { scroll: "bottom" },
      // A newly created user can land on a later page of the list, so end on the
      // save itself rather than waiting for the name to show up.
      { click: { role: "button", name: "Create User" }, wait: 4500 },
    ],
  },
];

const CUSTOM_KEY = "care_lazydemo_custom";

/** Scenarios pasted in at runtime, so a new demo needs no rebuild. */
export function customScenarios(): Scenario[] {
  try {
    const raw = localStorage.getItem(CUSTOM_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Scenario[]) : [parsed as Scenario];
  } catch {
    return [];
  }
}

export function saveCustomScenarios(json: string) {
  localStorage.setItem(CUSTOM_KEY, json);
}

export function allScenarios(): Scenario[] {
  return [...SCENARIOS, ...customScenarios()];
}

function pathMatches(pattern: string, path: string): boolean {
  const source = pattern
    .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\*\*/g, " ")
    .replace(/\*/g, "[^/]*")
    .replace(/ /g, ".*");
  return new RegExp(`^${source}/?$`).test(path);
}

/** Where a demo opens: its explicit `at`, else its first literal `match`. */
export function landingPath(s: Scenario): string | null {
  if (s.at) return s.at;
  return s.match?.find((m) => !m.includes("*")) ?? null;
}

/** The demo this page should run: its default, else its first match. */
export function scenarioForPath(path = window.location.pathname): Scenario | null {
  const hits = allScenarios().filter((s) => s.match?.some((m) => pathMatches(m, path)));
  if (!hits.length) return null;
  return hits.find((s) => s.default) ?? hits[0];
}

/** Which surface the current URL belongs to, so the dock lists only its demos. */
export function groupForPath(path = window.location.pathname): DemoGroup {
  if (path.startsWith("/facility/")) return "facility";
  if (path.startsWith("/admin")) return "admin";
  if (path === "/" || path === "") return "facilitypage";
  // /login and every other signed-out screen.
  return "landing";
}

/** Built-in demos for the current surface, plus any pasted-in custom ones. */
export function scenariosForPath(path = window.location.pathname): Scenario[] {
  const group = groupForPath(path);
  return [...SCENARIOS.filter((s) => s.group === group), ...customScenarios()];
}
