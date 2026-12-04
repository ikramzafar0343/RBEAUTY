# Nourd

RBEAUTY brand typeface (Hanken Design Co., designer Alfredo Marco Pradil). Loaded with
`next/font/local` in `src/app/layout.tsx` and exposed as the `--font-nourd` CSS variable.

| File | Weight | Used for |
|---|---|---|
| `nourd_light.woff2` | 300 | fine print, large display lines |
| `nourd_regular.woff2` | 400 | body copy |
| `nourd_medium.woff2` | 500 | nav, labels, buttons |
| `nourd_semi_bold.woff2` | 600 | headings, wordmark |
| `nourd_bold.woff2` | 700 | emphasis, prices |

The files are WOFF2 subsets (Basic Latin, Latin-1, general punctuation, ₨ and €) of the
original desktop TTFs, about 14 KB each. Heavy (800) is not used by any style and is not
shipped.

Licence: Hanken Design Co. EULA — https://hanken.co/eula/ . Web embedding requires the
matching web licence; keep proof of purchase with the brand assets.

Regenerate from the original TTFs with fonttools:

    pyftsubset nourd_regular.ttf --flavor=woff2 --layout-features='*' \
      --unicodes="U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20A8,U+20AC,U+2122,U+2190-2193,U+2212,U+2215,U+FEFF,U+FFFD" \
      --output-file=nourd_regular.woff2
