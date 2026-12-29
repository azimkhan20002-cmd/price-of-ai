# The Price of Intelligence

How long until another AI matches the smartest model for 90% less?

**About seven months.** From September 2023 through December 2026, 17 of 21 record scores got a match at a tenth of the price or less within a year. The other four records were all less than six months old when the data ended. We don’t know how long those four will take.

[Open the live dashboard](https://azimkhan20002-cmd.github.io/price-of-intelligence/) or [view the cover](./cover.png).

## Run it

Download [dist/index.html](./dist/index.html) and open it in a browser. The data, charts and font are inside the file. The dashboard works offline. Only **Check today's prices** requests a fresh price list.

To test and rebuild from the project folder, use Node.js and npm. The build runs esbuild through npx. It uses a cached copy when available and may download one on the first run.

```sh
node test.mjs
node build.mjs
```

The tests compare the same maths the page uses with [the saved answers](./data/golden.json). They cover both Pro settings, record holders, wait times, all 13 shopping delays and monthly prices at eight score levels.

The build writes `dist/index.html` and copies `cover.png` to `dist/cover.png`. To refresh the image, open `dist/index.html?cover=1` at 1800 × 1200 with a device pixel ratio of 1. Save a screenshot as `cover.png` in the project folder and build again.

To rebuild the data, run the numbered scripts in `pipeline` in order from an empty working folder. Epoch updates its scores often, so a new run can differ from the saved December 28, 2026 data.

## Read the charts

- **The drop** shows the lowest price for each score or higher. Drag to rotate, tap a block for prices or use the arrow keys. The stamp compares each level’s first price with its December 2026 price. It rounds the discount down to one decimal place.
- **Time to 90% off** starts a clock each time a listed model sets a new high score. The Kaplan-Meier median includes the time we saw each unfinished record wait. The OpenAI Pro switch changes all four views.
- **The receipt** compares two shoppers over 28 months. A always buys the highest score. B buys the cheapest model that matches or beats a past high score. Each line adds up consecutive months on the same model at each month’s price. Totals use unrounded prices, so printed lines can differ slightly from the total.
- **Today's shelf** shows December 2026. The red line connects the best buys. Select **Show all scores** to see models below 90 ECI. The model list includes those scores at all times.

## Sources and licences

- [LiteLLM](https://github.com/BerriAI/litellm) supplies the public price list under the MIT licence. We used 40 monthly snapshots from its Git history. [The data file](./data/data.json) includes each snapshot’s date and commit.
- [Epoch AI](https://epoch.ai/benchmarks) supplies the Epoch Capabilities Index (ECI) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We rounded scores to two decimals and paired them with prices. Of 291 scored models, 233 had a price match. The other 58 had no match or were never sold by the token.
- [Three.js and OrbitControls](./vendor/package/LICENSE) use the MIT licence. [Archivo](https://github.com/google/fonts/blob/main/ofl/archivo/OFL.txt) uses the SIL Open Font License 1.1.

## What the numbers leave out

“Smartest” means the highest ECI score on the price list that month. Scores have error bars. Requiring a match to score two points higher moves the median from seven months to eight. Including OpenAI Pro tiers in the original test brings it to six.

Prices are US dollars per million tokens, with three parts reading to one part writing. For open models with several hosts, we use the median host price. A million tokens is about 750,000 English words. The count varies by language and model. Bills can vary too. Companies may pay less than list price, and models that think longer can use more tokens per task.

A monthly snapshot can miss a price change. GPT-4 launched in March 2023, before the first snapshot. We dropped two price errors. Gemini 1.5 Pro had the Flash price in June 2024. Claude Instant had a misplaced decimal from November 2023 onward.

The live check compares input and output prices by listing key. A missing key can mean a listing changed names. The check leaves the saved history alone.

Built by Azim Pathan with GPT-6.3 Astra in ChatGPT Codex. Data work and checks by his Hermes agent.
