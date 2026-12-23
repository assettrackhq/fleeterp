# Bundled fonts

The WOFF2 files are unmodified static fonts from the official releases below.
They contain the full release character sets, including Latin, so the CSS does
not declare a `unicode-range`. Only regular Inter (400), semibold Inter (600),
and regular JetBrains Mono (400) are included.

| Local file | Release tag | Archive member | Bytes | SHA-256 |
| --- | --- | --- | ---: | --- |
| `inter-regular.woff2` | [Inter v4.1](https://github.com/rsms/inter/releases/download/v4.1/Inter-4.1.zip) | `web/Inter-Regular.woff2` | 111268 | `e06f6b1bc553aaea4e4668023ed0ab0a147129c3107f511bc7d03d361b0ae085` |
| `inter-semibold.woff2` | [Inter v4.1](https://github.com/rsms/inter/releases/download/v4.1/Inter-4.1.zip) | `web/Inter-SemiBold.woff2` | 114812 | `5cb7103e4e605989afebc03d989c79201e54b21b5183db33981f70db9178a301` |
| `jetbrains-mono-regular.woff2` | [JetBrains Mono v2.304](https://github.com/JetBrains/JetBrainsMono/releases/download/v2.304/JetBrainsMono-2.304.zip) | `fonts/webfonts/JetBrainsMono-Regular.woff2` | 92164 | `a9cb1cd82332b23a47e3a1239d25d13c86d16c4220695e34b243effa999f45f2` |

`OFL-Inter.txt` and `OFL-JetBrainsMono.txt` are the unmodified SIL Open Font
License texts from the respective archives. Their copyright notices apply to
the font software. No font is fetched at build time or runtime.
