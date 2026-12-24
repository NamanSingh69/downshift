# Metrics

## North Star: qualified reports per week

A qualified report shows savings of $1,000 a month or more, or a commitment offer, **and** was saved by email or opened by a second person.

People use a tool like this a few times a year, when an invoice hurts or prices change. Daily or monthly active users would always look bad and would push us towards pointless reminders. Finished reports alone are too easy: anyone can press the button with the example values. The first condition tells us the visitor is someone Meterline can help. The offer counts as well, because a team that cannot switch models has little to save and is the best customer. The save or share tells us they believed the number enough to act on it.

## Three input metrics

1. **Finish rate**: visitors who see a result. The form asks for numbers people do not know by heart, so this is where most will leave. Target: 25%.
2. **Second-person opens per report**: how often a shared link is opened by someone else, and how many of them then make their own report. This is the growth loop. Target: 0.3 new reports per finished report.
3. **Share of large bills**: reports with a current bill above $10,000 a month. It tells us whether a channel brings the right people. Target: 15%.

## What I would instrument first

Five events, counted on our own server without cookies or a third-party script:

1. page opened, with the referring site
2. text description sent, and whether it worked or fell back to the form
3. result shown, with the size band of the bill and of the saving
4. link copied or email left
5. shared report opened, and "check my own bill" pressed from it

The second event comes early because the text box is the one part that can fail without us noticing. If more than 15% of descriptions fall back to the form, that is a bug to fix the same day.

These events are not built yet. Reports and sign-ups are already stored, so North Star candidates can be counted from the database today; second-person opens cannot.

## The number that would change my direction

If 500 people finish a report and fewer than 5 ask for a call, the tool answers a question people like but will not pay to solve. I would stop adding traffic, and turn the calculator into a monthly price-change alert for a team's own setup, because that gives a reason to come back.

If the finish rate stays under 10% after two rounds of fixes, I would drop the form and start from an uploaded usage export.
