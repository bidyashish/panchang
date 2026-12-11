# Examples

Build first (`npm run build`), then:

```bash
node examples/usage-example.js         # every public function, with formatted output
node examples/library-verification.js  # the reference case (20 July 2025, Kelowna, BC)
```

Both load the built library from `../dist`. In your own project use
`require('@bidyashish/panchang')` instead.

Tithi, Nakshatra, Yoga and Karana are those prevailing at sunrise of the local day
(in the timezone you pass) that contains the given date.
