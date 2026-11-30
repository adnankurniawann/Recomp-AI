# 10. Final Day builds chat, a home feed and mentor recommendations

Status: accepted (2026-11-30). Replaces [ADR 0007](0007-three-tasks-left-for-final-day.md).

## Context

The STACK handbook asks teams to leave 2 to 3 substantive tasks for the Final Day build session
and judges "Final Day Execution" against the plan the team declared. The semifinal proposal
(section 5.4) declares three areas that differ from the tasks in ADR 0007, so the repository must
declare the same plan.

## Decision

These stay unbuilt until Final Day, labelled `final-day`, milestone M4:

1. **In-app chat and user reports.** A candidate and a team leader can message each other before
   the leader sends an invitation; WhatsApp and email stay private until the candidate accepts.
   Mentors get an inbox for questions before a booking. Users can report a review, a
   conversation, a profile or a suggested competition with a reason, and reports go to a queue on
   the admin page. A reported review stops counting in the score until an admin checks it, and
   the system flags a user who gives the lowest rating to all of their teammates.
2. **Home feed with boosted posts.** Students share competition results and projects, and forming
   teams post their open roles. A user can pay to boost a post so it shows more often; every
   boosted post carries a "Boosted" label, and the payment is simulated like the mentor checkout
   (ADR 0005).
3. **Mentor recommendations by competition history.** Each mentor is linked to the competitions
   they won or joined. When a team's competition matches one a mentor won before, the team page
   recommends that mentor with the past result as the reason.

If the trial finds a serious problem, one of them may be swapped for that fix, and the README
records the swap.

The ADR 0007 tasks (applying to a team, F-INV-05; the next competition for a complete team;
mentor ratings, F-MNT-06) move to a later version.

## Consequences

- Unlike ADR 0007, each area needs new tables and RLS (conversations and messages, reports, feed
  posts and boosts, mentor competition history), so Final Day starts with migrations.
- README lists all three under "Planned for Final Day", and TODO M4 tracks them.
