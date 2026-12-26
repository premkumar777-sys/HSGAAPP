# HSGA meeting: open questions and known limits

One list to take to the HSGA meeting. Each question says what the app does
today, so nothing is blocked while we wait. When HSGA answers, write the
answer under the question (with the date), then change the app and move the
item to "Answered" at the end.

Details for each area are in [data-model.md](data-model.md).

Last updated: 26 Dec 2026 (payment receipt from HSGA's sample; office
bearers; payslips).

---

## Part 1: Questions for HSGA

### Schools and units

1. **HSGA UID format.** Today: `HSGA-TG-S-000001`. HSGA's sample receipt of
   26 Dec 2026 shows `HSGA/TS/SCH/2026-042`. Is that the real format, and does
   the number restart every year? Numbers are permanent once given, so do not
   approve schools before HSGA answers.
2. **Who approves schools?** Today: Super Admin and State Officials. Should
   District Officials approve too?
3. **May Scout Masters / Guide Captains edit their own unit** (name, code)?
   Today: no.
4. **Extra school details from PRD §9** (affiliation status, effective
   dates, classes/sections). What do they mean for HSGA, and are they
   needed?

69. **Who needs a login?** HSGA sent its list of office bearers on 26 Dec 2026
    (names and posts only; kept out of this public repository). Which of them
    will use the system, and what is each person's email? State Officials see
    all student records, so only people who need it should have a login.
70. **Joint Secretary:** the Secretary's work (fees, uniform requests,
    payments) or only viewing? Today there is one Secretary role and no
    separate Joint Secretary.
71. **Second Super Admin:** which trusted HSGA person takes this over?

### Members

5. **Member ID format.** Today: `HSGA-TG-M-000001`. Should the number
   restart each year?
6. **Guardian consent.** Today the leader confirms consent was given. Must a
   signed consent form also be uploaded (now possible with Documents)?
7. **Required fields**, and does a new registration need approval?
8. **Membership validity and renewal rules** (how long, when to renew).
9. **Should the Secretary / Treasurer see member records** (for fees)?
   Today: no, they see schools only.
57. **Do students need an ID card?** The app's membership card shows only
    the signed-in person's own card, and students no longer sign in, so
    nobody can show or print a student's card today. The PRD lists "Digital
    ID/certificate access" for the mobile app without saying whose. Should
    leaders be able to show or print a student's card, and what should be on
    it (photo, Member ID, school, valid until)? Or does HSGA make its own?

### Attendance

10. **A leader checks in from outside the school area:** accept and mark it
    (today) or refuse it? Either way it does not count as a day at school.
11. **Default school area radius** (today 100 m). Does each school set its
    own?
15. **Fake (mocked) phone location:** today it is accepted, marked and does
    not count. Should it be refused?
16. **Fixed meeting days or times?** With them the portal could show the days
    a leader missed and a percentage. Today it shows days at school only.
17. **Who is alerted about check-ins to look at?** Today: the School
    Coordinator, District Official and Super Admin. Should a leader who has
    not checked in by a set time also raise an alert?
18. **Storing exact GPS coordinates:** the app keeps the leader's
    coordinates with each check-in as evidence (PRD §11). How long should
    they be kept, and who may see them?
58. **Once a visit, or in and out?** Today a leader checks in once, on
    arriving. Should they also check out when they leave?
59. **Do School Coordinators check in too?** Today only Scout Masters and
    Guide Captains do.
60. **Is the camp roll still wanted?** Today staff mark each child present or
    absent every day of a camp. We kept it when student attendance was
    removed, because it keeps track of the children while they are away.

### Training, badges and certificates

19. **The syllabus:** the requirements of each level, which are mandatory,
    and which need state approval.
20. **Who verifies and who approves:** district and state officials (today),
    or separate examiners / a testing board?
21. **Scores:** is there a score and a pass mark? Today: optional, 0–100.
22. **Do Scouts and Guides (and Cubs / Bulbuls) follow the same levels?**
23. **Must levels be done in order**, with a minimum time at each level?
24. **Correcting a mistake** in a verified or approved record: how, and by
    whom?
25. **Badge number format**, and which badges need state approval.

(Questions 26 to 30, about certificates, are set aside: see "Answered".)

### Audit log and security

31. **Should State Officials read the audit log** for their area? Today:
    Super Admin only.
32. **Lock an account after repeated wrong passwords?** Needs a paid
    Supabase plan or our own sign-in service. Today: alert only.
33. **Who else gets security alerts** (for example District Officials for
    their district)? Today: the Super Admin and the account owner.
44. **Should two-step sign-in (a code from a phone app) be required for
    officials?** It is built and off by default; the Super Admin ticks roles
    on the Sign-in security page. We suggest: Super Admin, State Officials,
    Secretary, Treasurer and District Officials. Do all of them have a
    smartphone for an authenticator app?
45. **How long before the apps sign out by themselves?** Today: web portal
    after 30 minutes without activity, mobile app when not opened for 7
    days. Leaders take rolls on their own phones, so a short mobile time
    means typing the password often.

### Reports

34. **Which reports do state and district offices send regularly**, and in
    what layout, so the exports can match?
35. **Is June to April the usual reporting year?**

### Documents

36. **Which document types do schools, members and leaders actually keep?**
    Today: a starting list of 12.
37. **Who may open restricted documents** (medical, police verification)?
    Today: Super Admin, District Officials, School Coordinators; not unit
    leaders or State Officials.
38. **How long should documents be kept** after a member or leader leaves?

### Finance

61. **Details for the top of the receipt:** HSGA sent a sample receipt on
    26 Dec 2026 and the receipt now follows it. Are its address, phone
    numbers, email and bank account the real ones? Some look like samples, and
    its website ends in `.org` while ours is `hsgatelangana.in`. The payslip
    HSGA sent on the same day has a different office address, phone and email.
    Which ones are right? The Super
    Admin types the real ones into Finance, Fees and bank details, before the
    first payment is marked completed: a receipt keeps the details of its day.
62. **HSGA's bank and UPI details:** the Super Admin types them into Finance,
    Fees and bank details. Slips cannot say where to pay until then.
63. **The fee amounts:** also typed there by the Super Admin or Secretary.
64. **Camp fees and camp expenses:** should they be linked to the camp, so its
    page shows what it cost? Today a camp fee is a line on the school's slip
    and an expense has the kind "Camps and events".
65. **Seal and signature on the receipt:** the sample has both. Should every
    receipt have them, whose signature, and can HSGA send clear images? The
    State Treasurer who signed the sample is not the one in HSGA's list of
    office bearers. Today
    the receipt says who confirmed the payment. The images must not go into
    the public code repository.
66. **QR code on the receipt:** the sample has one to check that a receipt is
    real. It needs a page anyone can open without signing in. May that page
    show the receipt number, school, amount, date and "Paid"? Today: no QR
    code.
67. **Academic year on the receipt:** today April to March, the same as the
    receipt number, from the date of the invoice. Is that right for HSGA?
68. **"Previous balance"** is on the sample but left out: a slip is paid in
    full in one payment, so it would always be ₹0. Is that fine?
72. **Payslips:** on 26 Dec 2026 HSGA sent a payslip it makes in Google Sheets
    for a paid, full-time Scout Master. Should the system make payslips, or
    was it only sent to show the office's letterhead? Salaries are not in the
    PRD or the agreement, so this would be new work with its own estimate.
    If yes: how many paid people, who enters and approves the salaries, may
    each person open their own payslip, and do days without a check-in reduce
    the pay? Today: a salary can only be entered as an expense, which a Super
    Admin approves; there is no staff list and no payslip.

### Camps and events

46. **Who approves camps and events?** Today: a school's events are
    approved by its district; district and state events by a State
    Official or the Super Admin. Nobody approves their own event. Does
    HSGA need a second step (for example the State Commissioner) for
    state events or camps away from home?
47. **Do camps need a guardian's consent per camp**, and a participant's
    medical details (allergies, medicines)? Today: only the member's
    general guardian consent; medical details per participant are not
    collected, because they are sensitive data about minors.
48. **Fees, budget and expenses for camps** (PRD §18 "budget"): wait for
    the finance link (question 64).
49. **Which kinds of events does HSGA run?** Today: camp, rally, jamboree,
    hike, training camp, competition, service project, other.
50. **The camp-roll distance:** default 300 m from the site, changeable per
    event. Is that right for large campsites?
52. **Photo consent for camp photos.** Camp photos usually show children.
    Does HSGA have (or need) a guardian's consent to photograph members and
    keep the photos? Who may see them? Today: everyone who can see the camp
    and has document access (leaders and officials in its area); any photo
    can be marked restricted. Photos are never public.
53. **Should State Officials upload camp documents?** Today they plan and
    approve state camps but can only view documents (they have no document
    upload right anywhere). The camp head, staff and District Officials
    upload.
54. **How late may a camp roll taken without signal be sent?** Today: any
    day of the camp, sent at any time later, with the location read at the
    site. Organisers see how many rolls for a day arrived late. Should there
    be a limit?
55. **Two staff take the same child's roll without signal.** Today the
    roll that reaches the server first counts; the other phone is told which
    marks were not used, and staff can correct them with a reason. Is that
    right, or should the camp head's roll always win?

### Notifications

56. **What may a phone push show?** Agreed with the team on 21 Dec 2026,
    to confirm with HSGA: camp, event and document pushes show the full
    message (for example "Camp duty: Winter Camp 2027"); security and
    attendance alerts show only "Security alert" or "Attendance alert",
    because they can name people or network addresses and a lock screen can
    be seen by anyone nearby. Pushes pass through Expo and Google
    (Firebase) to reach the phone. Is that acceptable?

### Hosting

43. **Paid database plan:** the free Supabase plan pauses after a week
    without use and has no automatic backups. When will HSGA pay for the
    Pro plan (about $25 / month), or who checks the app weekly until then?

---

## Part 2: Known limits (what the app does not do yet)

These are not questions; they are things to tell HSGA honestly.

### Because of the free Supabase plan

- **No account lockout** after wrong passwords, only alerts (see question
  32). Someone calling the sign-in service directly, not through our app,
  is not recorded, though Supabase still slows them down.
- **Storage is 1 GB:** about 2,000 scanned documents of 500 KB. Larger
  needs the paid plan.
- **The project pauses after 7 days without use**, and Supabase keeps no
  backups (see question 43). Our own weekly encrypted backup covers this
  (docs/backup-and-restore.md): up to a week of changes can be lost, and a
  restore takes about an hour by hand. A weekly backup also wakes the project.
- **The backup passphrase cannot be recovered:** if it is lost, every backup
  is unreadable. Keep it in a password manager and give a copy to an HSGA
  office bearer.
- **Lists show up to 10,000 rows:** the portal loads whole lists (members,
  documents, training queue, leaders' check-ins for the chosen dates,
  registers). Tested with a full-size year (1,500 members, 28,800
  check-ins): every page answers within about half a second. A state-wide
  list of check-ins over more than about 4 months can pass 10,000 rows; the
  page then asks for shorter dates. The audit log loads page by
  page and has no such limit. The slowest page is the training review queue
  when thousands of items wait (about 3 seconds to draw 2,700 items).
- **Reset emails go through Brevo:** sent from `no-reply@hsgatelangana.in`
  (connected 2026-12-22), at most 30 an hour. They stop if the Brevo key is
  deleted or the three Brevo records are removed from the domain's DNS
  (GoDaddy). The wording is in `supabase/templates/recovery.html`.
- **Automatic sign-out happens in the apps, not on the server:** ending
  idle sessions on the server is a paid feature. Someone who copies a
  signed-in session's token could keep using it until it expires (1 hour).
  "Sign out everywhere" ends all sessions; other devices may keep working
  for up to that hour.

### Not built yet

- **Mobile app:** archiving documents, editing document details and old
  versions are on the web portal only.
- **Mobile camera and photo picker** for documents has not been tried on a
  real Android phone yet, only in the browser preview. The next APK build is
  needed for it.
- **Reports:** saved as PDF, Excel or CSV on the web portal. The PDF is made
  through the browser's print window (choose "Save as PDF"). In the camps
  report, attendance shows only for camps the person runs; it does not list
  the schools that took part.
- **Search:** District Officials (and others who don't manage users) don't
  see district-level leaders in search, because there is no page for them
  to open.
- **Adding schools from Excel** adds new schools, units and logins. It does not
  change a school that is already in the system (for example to fill in its
  location later): do that on the school's page. Students are not in the sheet.
- **Member history** will gain projects once that module exists. Finance is
  per school, so it is not in a member's history.
- **Finance** is on the web portal only, not in the phone app. A photo of an
  expense's bill cannot be attached yet (only its number). GST is not on the
  slip.
- **An expense needs two people:** whoever enters it cannot approve it, so a
  Super Admin's own expense waits for the other Super Admin.
- **Camps and events, still to come:** budget and expenses (question 64).
  Camp photos are a list of files, opened one at a time; there is no photo
  gallery yet. Certificates of participation are set aside (question 29).
- **Camp roll without signal, its limits:**
  - The phone must open the camp (or the camp list) once with signal
    before the trip, so the member list is saved on it.
  - Saved rolls are sent only while the app is open, not in the
    background; the leader must open the app once back in signal.
  - Only the roll works without signal: corrections, registrations,
    photos and other pages need signal.
  - The app must have been signed in with signal before; signing in
    needs signal.
  - "Today" comes from the phone's clock without signal; a wrong clock
    can make the server refuse the roll (it is kept on the phone with the
    reason).
  - Not tried on a real phone in a no-signal area yet; it needs the next
    APK build.
- **Checking in at the school needs signal**, because the date and time are
  the server's; only the camp roll works without it.
- **GPS can be faked** on a phone set up for it. The app marks what the phone
  reports as a test location, but cannot catch every trick.
- **Each school needs its latitude and longitude** before a check-in there can
  count; until then it is saved as "to look at".
- **Phone push notifications** need the installed app (APK) and the
  user's permission; the web portal and the browser preview show
  notifications only when opened. A phone signed out without signal can
  keep receiving pushes for that account until someone else signs in on
  it, the push service reports it gone, or 60 days pass.
- **Translations (Telugu / Hindi):** planned for the end.
- **No separate online test copy:** the online project (Mumbai) is the
  real one, so it holds no test data. Testing happens on the developers'
  own computers.
- **Two-step sign-in has no backup codes:** a lost phone means asking the
  administrator to reset it. The Super Admin's own reset needs another
  administrator who manages users.
- **Students have no sign-in** (see "Answered"). Leaders and officials do
  everything for them; parents and students see nothing in the app.

### Setup to remember when going live

Done on 21 Dec 2026 for the online project (Mumbai, `ihekeydfvnsujjkcpnyj`):
sign-up off, minimum password length 10, sign-in address
https://hsgaapp.vercel.app (in `supabase/config.toml` under
`[remotes.production]`), the four server functions with `ALLOWED_ORIGINS`,
two Super Admins.

Done on 22 Dec 2026: weekly backup (first one stored and opened with the
passphrase), reset emails through Brevo from `hsgatelangana.in`, Firebase key
on Expo, two-step sign-in set up on both Super Admins and required for that
role, API row limit of 10,000.

Still to do:

- Replace the second Super Admin with a trusted HSGA person.
- Build a new APK with the `preview` profile (it uses the online project) and
  test notifications on a phone. The Firebase key is on Expo.
- Every new migration: `supabase db push --remote` after it is on main.

---

## Answered

(Move questions here with HSGA's answer and the date.)

- **Do students need a login?** No (meeting on 22 Dec 2026, confirmed on
  23 Dec 2026). Only officials, school coordinators, Scout Masters and Guide
  Captains sign in. Student sign-in is switched off, not deleted.
- **51. Can Members see camps and register themselves?** No: students do not
  sign in, so their unit leader registers them.
- **56, in part: should children get pushes on their own phones?** No:
  students do not sign in. The rest of question 56 is still open.
- **39. Finance** (told to the team, 24 Dec 2026; not in writing yet). Fees are
  registration, renewal, exam, camp and uniform, set by the Super Admin or
  Secretary. They are for the school; nothing per student. The school asks
  for uniforms, HSGA approves with the cost or rejects with a reason. The
  school pays the full amount once, with its own PhonePe, Google Pay or bank,
  or by cash or cheque through a named collector. HSGA marks it completed when
  the money arrives. The admin approves expenses.
- **40 and 41. Uniform stock and vendors:** not needed (24 Dec 2026).
- **Is student attendance needed?** No (told to the team by phone,
  24 Dec 2026; written confirmation still to come, because the PRD asks for
  it). Student rolls were removed from the database, the portal and the app.
  Leaders check in themselves instead. This also closes questions 12 (late
  rolls), 13 (leave) and 14 (members checking themselves in).
- **How do leaders check in?** (23 Dec 2026) By GPS against the school's saved
  coordinates, with no QR code to scan.
- **26 to 30. Certificates: set aside** (23 Dec 2026, told to the team by
  HSGA; written confirmation still to come). HSGA provides the certificates
  itself, because signatures and authorities differ by school and district.
  Nothing more is built for certificates: no signature or seal images, no
  certificates for badges, camps or events. What is already built (recommend,
  verify, approve, print, QR check page) stays as it is. The PRD asks for
  certificate generation with a QR code (section 14), so keep HSGA's written
  confirmation. If HSGA ever wants to use it, first settle: who signs at each
  level and with which images (27), the number format (28), which levels need
  state approval (30), and whether the public check page may show a child's
  full name (26).
