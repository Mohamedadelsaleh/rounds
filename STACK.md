# Rounds — stack decision, and why it is not the web build

Standing rule from Mohamed (18 Dec 2026): no house template. Each project rotates its stack so the build teaches
something new, and every project ships a README in English with an Arabic version beside it.

## What Rounds uses

| Layer | Choice | Why this one |
| --- | --- | --- |
| Runtime | Expo SDK 58, React Native 0.88, New Architecture, TypeScript strict | The only architecture since SDK 55. Expo owns signing, permissions and OTA, which is the week-eating part |
| Navigation | **Expo Router**, file-based, typed routes | Deliberately not the React Navigation native-stack the shared template ships. File routes give typed params and deep links free, so a README link can open one inspection inside the installed app |
| Server state | TanStack Query, cache persisted to expo-sqlite key-value storage | The screen paints last-known data before the network answers |
| Client state | Zustand, session/theme/draft only | Server data never lives here; that is how an RN codebase rots |
| Local truth | expo-sqlite, an outbox, written conflict rules | The device is a cache, the server is the truth, and nothing the inspector typed may exist only on the phone |
| Contracts | One Zod package consumed by app and API | A renamed field breaks the build, not the app at 2am |
| API | Vercel route handlers, argon2id, refresh rotation, Redis rate limits | Same shape as the web track's backend, so the backend is not rebuilt per project |
| Data | MongoDB Atlas free cluster, text and ids only | 512 MB, one project per app, images by URL |
| Media | Cloudinary signed uploads, compressed on device to ~1600 px | 25 credits a month is a hard ceiling, not a suggestion |
| Motion | Reanimated and Gesture Handler, 120-220 ms | Shorter than the web standard: a phone is closer to the hand |
| Charts | Victory Native on Skia (v4) | Also covers custom drawing later |
| Tests | Jest and React Native Testing Library, Maestro for flows | The critical path tested the way a person walks it |
| Release | GitHub Actions, per-ABI APKs on a Release | Free on public repos; the APK is the proof, a URL is not |

## Why it is not Airframe's shadcn build

Read from the code on 18 Dec 2026, not from a description: Mohamedadelsaleh/airframe-maintenance-control, live at
https://airframe-maintenance-control.vercel.app. Next.js App Router with server actions (`src/app/actions.ts`),
shadcn-style primitives in `src/components/ui` on Radix Slot with class-variance-authority, clsx and tailwind-merge,
Tailwind with CSS variables for theming and a `theme-toggle.tsx`, `@tanstack/react-table` for the tables,
framer-motion, and the MongoDB driver called directly from `src/lib/db.ts`.

It is also the same domain as Rounds: maintenance and facilities. So this is one problem solved on two machines,
which is a better story than two unrelated apps, and it makes the differences specific rather than stylistic.

| Question | Airframe (web) | Rounds (phone) |
| --- | --- | --- |
| Where data changes | Server actions in the same Next process | A separate API; every write lands in a local outbox first and syncs later |
| First paint | Rendered by the server | Read from a persisted query cache on the device, hydrated before render |
| Components | shadcn source owned in the repo, styled with Tailwind | Native primitives built from design tokens; there is no DOM and no Tailwind |
| Long lists | TanStack Table in the DOM | FlashList with memoised rows, budgeted at 5,000 rows at 60 fps |
| Theme | CSS variables plus a toggle component | A native theme provider behind a sun/moon button level with the tabs |
| Motion | framer-motion on the main thread | Reanimated on the UI thread, 120-220 ms |
| Where it runs | A URL | A signed APK installed on a phone |
| The hard part | Composition, routing and server rendering | Losing the network, keeping the device the cache and the server the truth, and shipping a file that installs |

Copying the shadcn approach would copy the parts that do not exist on a phone and skip the part that is hard.

## Rotation, so the next app is not this app again

Registered in PORTFOLIO.md. The next React Native project must differ in at least two of: navigation (React
Navigation instead of Expo Router), local storage (WatermelonDB or MMKV instead of expo-sqlite), data layer
(tRPC or REST + SWR instead of TanStack Query), or distribution (EAS Build instead of Actions). Same rule for the
web track. A stack is chosen per project and written down before the first commit, not inherited.

## Documentation: the README pair

Every project ships two READMEs, both complete, neither a summary of the other:
- `README.md` in English
- `README.ar.md` in Arabic, written to be spoken aloud in an interview, not translated word for word from the English

Each opens with the APK link, then what the app does, what it proves, the architecture diagram, the data model, the
caching and offline decisions, how to run it, and the screenshots. The two link to each other at the top. Written
before the week closes, not after.
