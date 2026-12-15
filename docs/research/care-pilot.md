# Citrus Care: does the advice help?

**Status: protocol only. No participants or expert results yet.** The proposed
Android v0.2.7 changes how the app records evidence. It does not establish
diagnostic accuracy or prove that an action helped.

**Pilot metric:** growers with a documented action and an observation at
least seven study days later, by day 30, divided by **all enrolled growers**.
This measures follow-through, not efficacy. Include "Not sure" in completion
and break it out in the results. Report missing visits and independent plant
outcomes separately. Never count a higher AI score as a recovered plant.

## Before testing

- Pick one app build, device configuration and model per worksheet. Record
  these settings and the protocol version in a separate study notebook.
  Freeze cases, order, definitions, and exclusions before seeing outputs.
- Obtain consent for the specific records and images to be reviewed. Keep a
  withdrawal process and a deletion date. Use assigned study IDs, not names.
  No backups, locations, photos or free-text notes go into the worksheet.
  Keep completed worksheets and any consent records outside the repository.
- Start with adult growers of container citrus. Avoid extrapolating these
  results to other plants. No study participant should act on unreviewed
  advice as part of the trial.

## Three checks

1. **Expert assessment: 50 distinct cases.** Include healthy controls,
   ambiguous photos and common lookalikes. A horticulturist documents acceptable
   next steps, including deferral, using the case history before viewing the AI
   output. Then grade the first recommended action against that reference.
   Any potentially harmful advice anywhere overrides the grade as unsafe.
   Resolve disagreements with a second reviewer, retaining uncertainty if
   unresolved. Log failures and pending reviews. Report counts over all 50.
   Any unsafe suggestion blocks use of that advice in the field pilot until
   corrected and re-reviewed. This is an advice audit, not diagnostic accuracy.
2. **Repeatability: 20 plants, five new photos per plant.** Same physical
   subject, same session, no intervening care. Use a standard frame, a second
   standard frame, another angle, another distance and different lighting.
   Record the five scores in that order; use null for a failed assessment.
   Separately code whether the first proposed action means the same thing in
   all five outputs. Report incomplete sets, the maximum within-plant range,
   plants spanning at least five points (the retired threshold), and action
   disagreements. Inspect disagreements before field use. Stable advice can
   still be wrong.
3. **Field check: 20 growers, 30 days.** Enroll one tree per grower and
   register every row on day 0, including dropouts. Define a visible sign
   upfront and collect a baseline with a repeatable frame. Record the first
   care action logged during the trial and its linked follow-up, not the
   best-looking pair. Use local calendar day offsets 0 through 30. In
   Plants > plant > Care log, log the action when taken, then record the
   observation at the seven-day cue. The cue is not an instruction to repeat
   care. An independent reviewer, blinded to scores and grower ratings,
   compares day 0 and day 30 evidence against the predefined sign. Record
   other interventions separately. A before/after pilot cannot attribute
   recovery to the app. A benefit claim needs a controlled study.

## Offline tally

Start from [the blank worksheet](care-pilot.example.json). Enter one object
per case, plant or grower in the corresponding array. IDs must be unique
within each array. Examples below are synthetic, not findings.

```json
{
  "model": "lfm2-5-vl-450m",
  "expert": [{ "id": "E01", "advice": "pending" }],
  "repeats": [{ "id": "R01", "scores": [60, 65, 61, 60, 59], "sameFirstAction": false }],
  "growers": [{ "id": "G01", "actionDay": 2, "followUpDay": 9, "observed": "unsure", "independent": "same" }]
}
```

- Advice: appropriate, inappropriate, unsafe, uncertain, no-output or pending.
- First action: true, false or null if not comparable. Partial sets are
  excluded from range and action counts but stay in enrollment.
- Observed: better, same, worse, unsure. Independent: better, same, worse,
  uncertain. Use null for any missing day or assessment. Start a grower with
  all four fields null. Do not turn missing outcomes into "same."
- Run after installing the mobile dependencies, from the repository root:

```sh
node apps/mobile/scripts/evaluate-pilot.mjs /path/outside/repo/pilot.json
node --test apps/mobile/scripts/evaluate-pilot.test.mjs
```

The tally reads only the specified worksheet. No network calls, photos or
app telemetry. Targets are sample plans, not pass marks. Report counts
alongside denominators and flag incomplete enrollment. Never use game
completion, unit tests or this worksheet alone as evidence of skill transfer.
