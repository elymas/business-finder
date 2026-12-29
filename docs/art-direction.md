# 삽화와 서체

장식용 그림은 OpenAI 내장 이미지 생성 도구(Built-in ImageGen)로 만들었다. 표지 두 장과 2열 3행으로 구성된 카드 원화 네 장을 각각 생성했다. 카드 원화를 왼쪽 위부터 행 순으로 나누고 WebP로 저장했다. 제목·회사명·점수와 같은 정보는 웹 본문에 둔다. 경로는 모두 저장소 루트 기준이다.

[아이디어 표지](../public/art/coast.webp)는 2172 × 724, [보고서 표지](../public/art/journal.webp)는 1800 × 600이다. 카드 24장의 폭은 764픽셀이다. 새 카드는 같은 분야의 기존 이미지를 사용한다. 그림을 추가하려면 `public/art/<slug>.webp`와 `src/data/editorial.ts`의 해당 항목을 함께 관리한다. 제호의 쌍안경은 [별도의 SVG](../public/binoculars.svg)로 그렸다.

영문 제호에는 Fraunces, 본문에는 Pretendard 가변 서체 기반의 BeaconSans, 표제에는 Noto Serif KR 기반의 BeaconSerif를 쓴다. 한국어 웹폰트는 필요한 글자를 추려 새 이름으로 저장했다. 다음 파일에서 원본 서체의 라이선스를 확인할 수 있다.

- [Pretendard](../public/fonts/pretendard-license.txt)
- [Noto Serif KR](../public/fonts/noto-serif-kr-license.txt)
- [Fraunces](../public/fonts/fraunces-license.txt)

## 생성에 사용한 프롬프트

각 항목을 열면 원문과 최종 파일을 확인할 수 있다.

<details>
<summary>아이디어 표지</summary>

- [`public/art/coast.webp`](../public/art/coast.webp)

```text
Use case: illustration-story. Asset type: extra-wide panoramic hero painting for a Korean independent business discovery journal. A gorgeous, graphic screen-printed gouache landscape, sunny, tranquil, optimistic and poetic, reminiscent of a midcentury hand-printed seaside tourism poster and a sophisticated contemporary editorial illustration. Panoramic 3:1 wide format, edge to edge art, without any text.
Scene: A majestic white lighthouse with a bright vermilion-red lantern roof and a tiny red-roofed keeper's cottage on a rocky pine-covered coastal headland in the RIGHT third. Bold dark teal windswept pines, angular ochre and blue-grey rocks and late summer sea grasses stepping into a luminous blue-green sea with streaks of ivory foam and glinting reflected light. One little ivory sailboat with a tiny scarlet pennant at 57% across the image, some small, loose brush-ink silhouettes of swallows in flight, and hazy layered jade-blue headlands far away on the horizon. Powder-blue sky with sweeping ivory cloud banks in the upper right. No people. Restrained deep Prussian blue and petrol teal shadows, luminous turquoise water, sage greens, crispy warm ivory paper highlights, small brilliant orange-red accents. Expressive shapes, flat graphic color blocks, visible delicate dry brush marks, subtle analog print grain on paper, crafted edges, fine architectural details. High quality contemporary book cover art.
Composition CRITICAL: extremely wide horizontal scene. Lighthouse centered at x=78% and occupies 42% of the canvas height with roof at y=20%, well away from edges. Ocean horizon at y=64%, sailboat at x=57%. All focal objects between 50% and 92% across the composition. The LEFT 42% must be mostly empty light warm ivory sky, like unprinted cream-white paper with only very faint light-colored distant land and water along the bottom edge, seamlessly blending into the active scene on the right. This light ivory negative space is reserved for later web typography. NO letters, words, numbers, typography, signs, logos, frames, margins, outlines around the painting, watermarks or UI. No photorealism, no gradients, no 3D.
```

</details>

<details>
<summary>주간 보고서 표지</summary>

- [`public/art/journal.webp`](../public/art/journal.webp)

```text
Use case: illustration-story. Asset type: a single panoramic 3:1 landscape banner gouache painting for the weekly review archive in an indie research journal. Sophisticated, charming, graphic mid-century screen-print illustration, fine tactile vintage printmaking grain, dry-brushed edges.
Bright early morning at the seaside. On the right side of the image we look across the desk of a researcher facing the blue-green ocean at a lighthouse. A beautifully detailed open cream notebook with tiny abstract ink marks and one sketched sailboat, a wooden vermilion pencil lying diagonally across it, a pair of deep teal vintage binoculars next to the notebook on a warm honey-colored wooden table and a single ivory coffee cup casting a navy shadow. In the background, sunlit sea with an ivory sailboat and hazy jade headlands under a tranquil pale blue sky, just a couple of dark green pine branches in the far upper right corner. A loose warm ivory curtain at the left. Petrol teal, navy, cream, orange-red and muted gold, artfully simplified flat shapes with richly printed textures, fine highlights.
CRITICAL composition: extra wide aspect ratio 3:1, entire LEFT HALF remains mostly blank warm light ivory unprinted paper, with almost no detail, for later text. Still life objects are grouped ONLY on the right centered at x=74%, all between x=54-91%, y=25%-80% of the canvas. Show the entire binoculars and notebook at a slight overhead angle with breathing room. Striking refined contemporary editorial artwork, friendly, crisp and sunny. No humans. No words, no letters or text or numbers anywhere, no logos, no signatures, no typography, no UI, no frames, no borders. No photography, no 3D, no washed-out appearance.
```

</details>

<details>
<summary>카드 원화 1</summary>

- [`public/art/fincontent-review-queue.webp`](../public/art/fincontent-review-queue.webp)
- [`public/art/proof-of-value-proposal-drafter.webp`](../public/art/proof-of-value-proposal-drafter.webp)
- [`public/art/agent-build-permit-check.webp`](../public/art/agent-build-permit-check.webp)
- [`public/art/call-center-ai-metrics.webp`](../public/art/call-center-ai-metrics.webp)
- [`public/art/dc-grid-delay-check.webp`](../public/art/dc-grid-delay-check.webp)
- [`public/art/safety-stock-drift-watch.webp`](../public/art/safety-stock-drift-watch.webp)

```text
Use case: illustration-story. Create ONE unified printed editorial illustration sprite atlas, LANDSCAPE 3:2 aspect ratio, designed as an exact grid of SIX equally-sized banner tiles in TWO columns and THREE rows. 2 across, 3 down. Each individual tile is horizontal and panoramic, 2.25:1 aspect. Each picture fills its half-width by one-third height area exactly. Each rectangle has its own continuous, softly colored paper background that meets the next picture's color directly, absolutely NO margins, dividers, white lines, borders, grid strokes, frames or rounded corners. No images crossing boundaries.
Art direction: gorgeous analog gouache and screen printed still lifes for a collectible Korean business field guide, charming clever metaphors represented through instantly recognizable and beautifully drawn tangible objects, like small editorial cut-paper collages with hand-brushed deep teal ink details, clean confident silhouettes, rich opaque color, very fine vintage lithograph print grain. A single medium sized object grouping per tile with a small cast shadow. Center each grouping at x=50%, y=52% within its own tile, occupying about 52% of the tile width and 76% of its height, generous empty color beyond, mostly blank top right corner. Strong individual silhouettes in navy-teal, warm white, touches of vermilion, gold, sage green, with each vignette on a different lightly textured PALE solid color. Softly sunlit, consistent slightly overhead view. Colorful, playful, sleek, highly art directed. NO photography, no 3D render, no corporate vectors, no outlines around tiles. Absolutely NO text, no words, no letters, no numbers, no logos, no labels or watermarks, only abstract lines, lucid symbols and shapes on papers and screens.
Exact reading order, only these six vignettes, left to right:
Row 1 left: a large dark teal and vermilion wooden rubber stamp pressing a round vermilion check mark onto an off-white approved document stack with a gold binder clip, a vintage navy fountain pen, pale duck-egg mint paper background.
Row 1 right: an expanding colorful financial bar chart on an ivory proposal presentation easel with a hand-drawn rising vermilion curved arrow, some stacked mustard gold coins and a tiny potted plant, pale yellow-butter paper background.
Row 2 left: a charming small white metal desktop robot with dark navy glass face, two ivory eyes, a red antenna, and a large ultramarine shield with a white check mark beside it, on pale sky blue paper background.
Row 2 right: a dark teal vintage call center headset with a microphone, backed by an ivory speech balloon with small orange voice waveform and three miniature bars, on blush peach paper background.
Row 3 left: an electricity pylon beside an industrial data center building with a large yellow lightning bolt and a tiny pine, pale lavender grey paper background.
Row 3 right: a little opened cardboard shipment box, two more taped parcels stacked behind, and a small round teal clock with orange hands on pale sage green paper background.
```

</details>

<details>
<summary>카드 원화 2</summary>

- [`public/art/deposit-drift-watch.webp`](../public/art/deposit-drift-watch.webp)
- [`public/art/failed-automation-rule-review.webp`](../public/art/failed-automation-rule-review.webp)
- [`public/art/quote-config-assist.webp`](../public/art/quote-config-assist.webp)
- [`public/art/retired-app-payment-check.webp`](../public/art/retired-app-payment-check.webp)
- [`public/art/agent-telemetry-review.webp`](../public/art/agent-telemetry-review.webp)
- [`public/art/ai-site-scheduling.webp`](../public/art/ai-site-scheduling.webp)

```text
Use case: illustration-story. Create ONE unified printed editorial illustration sprite atlas, LANDSCAPE 3:2 aspect ratio, designed as an exact grid of SIX equally-sized banner tiles in TWO columns and THREE rows. 2 across, 3 down. Each individual tile is horizontal and panoramic, 2.25:1 aspect. Each picture fills its half-width by one-third height area exactly. Each rectangle has its own continuous, softly colored paper background that meets the next picture's color directly, absolutely NO margins, dividers, white lines, borders, grid strokes, frames or rounded corners. No images crossing boundaries.
Art direction: gorgeous analog gouache and screen printed still lifes for a collectible Korean business field guide, charming clever metaphors represented through instantly recognizable and beautifully drawn tangible objects, like small editorial cut-paper collages with hand-brushed deep teal ink details, clean confident silhouettes, rich opaque color, very fine vintage lithograph print grain. A single medium sized object grouping per tile with a small cast shadow. Center each grouping at x=50%, y=52% within its own tile, occupying about 52% of the tile width and 76% of its height, generous empty color beyond, mostly blank top right corner. Strong individual silhouettes in navy-teal, warm white, touches of vermilion, gold, sage green, with each vignette on a different lightly textured PALE solid color. Softly sunlit, consistent slightly overhead view. Colorful, playful, sleek, highly art directed. NO photography, no 3D render, no corporate vectors, no outlines around tiles. Absolutely NO text, no words, no letters, no numbers, no logos, no labels or watermarks, only abstract lines, lucid symbols and shapes on papers and screens.
Exact reading order, only these six vignettes, left to right:
Row 1 left: a cream classical bank facade beside a turquoise piggy bank with gold coins exiting from its back, on pale pink paper background.
Row 1 right: a folded long utility bill with a red question mark beside a dark teal circular gear and mechanical pencil, on pale sage green paper background.
Row 2 left: a dark teal semi truck tractor without trailer seen from three quarters, beside a white page with checkmarks and small gear on butter cream paper background.
Row 2 right: retro beige computer with a large coral red power button symbol on its monitor and an unplugged power cable beside a small pile of gold coins, on pale lilac paper background.
Row 3 left: a large magnifying glass over a rectangular dark teal display with a yellow and orange heartbeat pulse line and smaller server box, on light blue paper background.
Row 3 right: an orange construction worker's helmet next to a little cream desk calendar and a rolled out blueprint, on pale apricot paper background. Keep at least 10% padding on top and bottom in each tile.
```

</details>

<details>
<summary>카드 원화 3</summary>

- [`public/art/ap-ar-ops-agent.webp`](../public/art/ap-ar-ops-agent.webp)
- [`public/art/campaign-localization-workflow-ai.webp`](../public/art/campaign-localization-workflow-ai.webp)
- [`public/art/exception-rulebook.webp`](../public/art/exception-rulebook.webp)
- [`public/art/local-guardrail-sign-off.webp`](../public/art/local-guardrail-sign-off.webp)
- [`public/art/memory-sku-consolidation.webp`](../public/art/memory-sku-consolidation.webp)
- [`public/art/po-shortage-early-warning.webp`](../public/art/po-shortage-early-warning.webp)

```text
Use case: illustration-story. Create ONE unified printed editorial illustration sprite atlas, LANDSCAPE 3:2 aspect ratio, designed as an exact grid of SIX equally-sized banner tiles in TWO columns and THREE rows. 2 across, 3 down. Each individual tile is horizontal and panoramic, 2.25:1 aspect. Each picture fills its half-width by one-third height area exactly. Each rectangle has its own continuous, softly colored paper background that meets the next picture's color directly, absolutely NO margins, dividers, white lines, borders, grid strokes, frames or rounded corners. No images crossing boundaries.
Art direction: gorgeous analog gouache and screen printed still lifes for a collectible Korean business field guide, charming clever metaphors represented through instantly recognizable and beautifully drawn tangible objects, like small editorial cut-paper collages with hand-brushed deep teal ink details, clean confident silhouettes, rich opaque color, very fine vintage lithograph print grain. A single medium sized object grouping per tile with a small cast shadow. Center each grouping at x=50%, y=52% within its own tile, occupying about 52% of the tile width and 76% of its height, generous empty color beyond, mostly blank top right corner. Strong individual silhouettes in navy-teal, warm white, touches of vermilion, gold, sage green, with each vignette on a different lightly textured PALE solid color. Softly sunlit, consistent slightly overhead view. Colorful, playful, sleek, highly art directed. NO photography, no 3D render, no corporate vectors, no outlines around tiles. Absolutely NO text, no words, no letters, no numbers, no logos, no labels or watermarks, only abstract lines, lucid symbols and shapes on papers and screens.
Exact reading order, only these six vignettes, left to right:
Row 1 left: a dark teal vintage calculator by a stack of invoices held with a brass clip and a gold coin, pale apricot paper background.
Row 1 right: a vermilion and ivory megaphone next to a small desk globe with green continents and two tiny yellow stars on powder blue paper background.
Row 2 left: an open cream factory rulebook with a prominent warning triangle on one page, a tiny metal gear and red pencil beside it, on pale pistachio green paper background.
Row 2 right: a cork pinboard with pinned colorful ad poster showing mountains and sun, color palette swatches and a small green circular tick emblem, on pale pink paper background.
Row 3 left: two dark green computer memory modules partially stacked, a large black circuit chip beside them on pale lilac paper background.
Row 3 right: a small cargo ship with vermilion and teal containers with a little alarm bell, on light ivory ochre paper background. Leave extra 10% padding on top and bottom in each tile.
```

</details>

<details>
<summary>카드 원화 4</summary>

- [`public/art/rcm-vendor-router.webp`](../public/art/rcm-vendor-router.webp)
- [`public/art/refurb-grade-sheet.webp`](../public/art/refurb-grade-sheet.webp)
- [`public/art/robot-kpi-ledger.webp`](../public/art/robot-kpi-ledger.webp)
- [`public/art/sea-ai-pilot-value-check.webp`](../public/art/sea-ai-pilot-value-check.webp)
- [`public/art/tier-2-3-bottleneck-finder.webp`](../public/art/tier-2-3-bottleneck-finder.webp)
- [`public/art/token-guardrail-check.webp`](../public/art/token-guardrail-check.webp)

```text
Use case: illustration-story. Create ONE unified printed editorial illustration sprite atlas, LANDSCAPE 3:2 aspect ratio, designed as an exact grid of SIX equally-sized banner tiles in TWO columns and THREE rows. 2 across, 3 down. Each individual tile is horizontal and panoramic, 2.25:1 aspect. Each picture fills its half-width by one-third height area exactly. Each rectangle has its own continuous, softly colored paper background that meets the next picture's color directly, absolutely NO margins, dividers, white lines, borders, grid strokes, frames or rounded corners. No images crossing boundaries.
Art direction: gorgeous analog gouache and screen printed still lifes for a collectible Korean business field guide, charming clever metaphors represented through instantly recognizable and beautifully drawn tangible objects, like small editorial cut-paper collages with hand-brushed deep teal ink details, clean confident silhouettes, rich opaque color, very fine vintage lithograph print grain. A single medium sized object grouping per tile with a small cast shadow. Center each grouping at x=50%, y=52% within its own tile, occupying about 52% of the tile width and 76% of its height, generous empty color beyond, mostly blank top right corner. Strong individual silhouettes in navy-teal, warm white, touches of vermilion, gold, sage green, with each vignette on a different lightly textured PALE solid color. Softly sunlit, consistent slightly overhead view. Colorful, playful, sleek, highly art directed. NO photography, no 3D render, no corporate vectors, no outlines around tiles. Absolutely NO text, no words, no letters, no numbers, no logos, no labels or watermarks, only abstract lines, lucid symbols and shapes on papers and screens.
Exact reading order, only these six vignettes, left to right:
Row 1 left: an ivory clinic building topped with a small green cross and a blue clipboard with checkmarks and a forked arrow on a pale apricot paper background.
Row 1 right: a dark teal smartphone at an angle with a green battery meter on its glass, and a small wrench, pale mint paper background.
Row 2 left: a large mechanical orange industrial robot arm with a gripper lifting a cube above a miniature conveyor belt, on pale baby blue paper background.
Row 2 right: a cream and vermilion model rocket upright on a little launch pad beside a small notepad with a graph on light golden yellow paper background.
Row 3 left: an ivory factory with three chimneys and a dark teal bent pipe with a brass valve on pale sage paper background.
Row 3 right: an antique dark teal speedometer gauge with red pointer, small gold tokens and an electronic integrated circuit on light pink paper background. Leave extra 10% padding on top and bottom in each tile.
```

</details>
