# 2027-CRACK — FDE interview prep tracker

A tiny, zero-dependency web app for spaced repetition, a pattern→trigger cheat sheet, and system design building blocks.

## Run
```bash
git clone https://github.com/Arya25/2027-CRACK && cd 2027-CRACK
node server.js          # needs Node 18+
# open http://localhost:3000
```

## Daily loop (≈ 1.5–2 hrs)
1. **Today tab** – clear due reviews (blank editor first, then rate honestly).
2. Learn 1–2 new problems; **log each with trigger / invariant / gotcha**.
3. Once a week: a 15-min system design blank-page drill.
4. `git add data/prep.json && git commit -m "prep update" && git push`

## Get interviewed by the AI
Push `data/prep.json`, then say: *"Read data/prep.json and interview me."* The **Share** tab also generates a snapshot + prompt.

Your data is stored in `data/prep.json` (committed to git = history of your progress).
