import { Array, Option } from 'effect'
import type { Html, HtmlBuilder } from 'foldkit/html'

import {
  Catalog,
  Difficulty,
  type History,
  Problem,
  type Strand,
  type Topic,
} from '../core'
import { worksheetRouter } from '../route'
import {
  blankView,
  iconView,
  proseView,
  tableView,
  tokensView,
} from './math'
import { STRAND_VISUALS } from './strand-art'
import {
  strandArtTransitionClass,
  strandTitleTransitionClass,
} from './transitions'

export type MainMatProps<Message> = Readonly<{
  strands: ReadonlyArray<Catalog.Strand>
  maybeStrand: Option.Option<Strand>
  maybeSubStrand: Option.Option<string>
  searchText: string
  comingSoonShown: boolean
  statsDifficulty: Difficulty.StatsDifficulty
  mixTopicIds: ReadonlyArray<string>
  historySummary: History.HistorySummary
  clearHistoryConfirming: boolean
  mode: 'page' | 'drawer'
  onSelectStrand: (maybeStrand: Option.Option<Strand>) => Message
  onSelectSubStrand: (maybeSubStrand: Option.Option<string>) => Message
  onSelectStatsDifficulty: (difficulty: Difficulty.StatsDifficulty) => Message
  onClearSearch: Message
  onToggleComingSoon: Message
  onToggleMixTopic: (topicId: string) => Message
  onClickClearHistory: Message
  onConfirmClearHistory: Message
  onCancelClearHistory: Message
  onCloseDrawer?: Message
}>

const levelUrl = (topic: Topic, level: number): string =>
  worksheetRouter({
    topicId: topic.id,
    level,
    count: Option.none(),
    seed: Option.none(),
  })

const exerciseCountLabel = (
  strand: Catalog.Strand,
  showSoon: boolean,
): string =>
  showSoon && strand.comingSoonCount > 0
    ? `${strand.readyCount} ready · ${strand.comingSoonCount} coming soon`
    : `${strand.readyCount} ${strand.readyCount === 1 ? 'exercise' : 'exercises'}`

const strandArtworkView = <Message>(
  strand: Strand,
  containerClass: string,
  imgClass: string,
  h: HtmlBuilder<Message>,
): Html => {
  const visual = STRAND_VISUALS[strand]
  return h.div(
    [h.Class(`relative overflow-hidden bg-paper ${containerClass}`)],
    [
      h.img([
        h.Src(visual.image),
        h.Alt(visual.alt),
        h.Attribute('referrerpolicy', 'no-referrer'),
        h.Class(
          `h-full w-full object-cover transition-transform duration-200 ${imgClass}`,
        ),
      ]),
    ],
  )
}

const tableSamplePreviewView = <Message>(
  rows: ReadonlyArray<ReadonlyArray<Problem.Cell>>,
  h: HtmlBuilder<Message>,
): Html =>
  h.div(
    [
      h.AriaHidden(true),
      h.Class(
        'graph-paper flex h-[96px] items-center justify-center overflow-hidden border-b border-line px-3',
      ),
    ],
    [
      h.div(
        [h.Class(rows.length > 2 ? 'origin-center scale-[0.72]' : '')],
        [tableView(rows, blankView(h), h)],
      ),
    ],
  )

const textSamplePreviewView = <Message>(
  topic: Topic,
  h: HtmlBuilder<Message>,
): Html => {
  if (Problem.isProse(topic.sample)) {
    return h.div(
      [
        h.AriaHidden(true),
        h.Class(
          'graph-paper flex h-[96px] items-center border-b border-line px-4',
        ),
      ],
      [
        h.p(
          [h.Class('line-clamp-3 text-[13px] leading-relaxed text-ink')],
          proseView(topic.sample, h),
        ),
      ],
    )
  }

  const isSingleValue = topic.sample.length === 1

  return h.div(
    [
      h.AriaHidden(true),
      h.Class(
        'graph-paper flex h-[96px] items-center justify-center gap-2 border-b border-line px-3 font-math text-[21px] font-medium text-ink tabular-nums',
      ),
    ],
    [
      ...tokensView(topic.sample, h),
      isSingleValue ? h.span([h.Class('font-math text-muted')], ['=']) : h.empty,
      isSingleValue
        ? h.span([
            h.Class(
              'inline-block h-7 w-8 rounded-md border-2 border-accent bg-surface',
            ),
          ])
        : h.empty,
    ],
  )
}

const diagramSamplePreviewView = <Message>(
  diagrams: ReadonlyArray<Problem.Token>,
  h: HtmlBuilder<Message>,
): Html =>
  h.div(
    [
      h.AriaHidden(true),
      h.Class(
        'graph-paper flex h-[96px] items-center justify-center overflow-hidden border-b border-line px-4 py-2',
      ),
    ],
    [
      h.div(
        [
          h.Class(
            'flex max-h-[82px] w-full items-center justify-center [&>svg]:max-h-[80px] [&>svg]:w-auto',
          ),
        ],
        tokensView(diagrams, h),
      ),
    ],
  )

const samplePreviewView = <Message>(
  topic: Topic,
  h: HtmlBuilder<Message>,
): Html => {
  const diagrams = Array.filter(topic.sample, Problem.Token.guards.Diagram)
  if (Array.isArrayNonEmpty(diagrams)) {
    return diagramSamplePreviewView(diagrams, h)
  }
  return Option.match(
    Array.findFirst(topic.sample, Problem.Token.guards.Table),
    {
      onSome: ({ rows }) => tableSamplePreviewView(rows, h),
      onNone: () => textSamplePreviewView(topic, h),
    },
  )
}

const exerciseTileView = <Message>(
  props: MainMatProps<Message>,
  topic: Topic,
  h: HtmlBuilder<Message>,
): Html => {
  const inMix = Array.contains(props.mixTopicIds, topic.id)
  const isStatsStrand = topic.strand === 'Statistics and probability'
  const launchLevel = isStatsStrand
    ? Difficulty.levelForDifficulty(topic, props.statsDifficulty)
    : 1
  const baseSummary = isStatsStrand
    ? `${props.statsDifficulty} · ${topic.levels.length} ${topic.levels.length === 1 ? 'level' : 'levels'}`
    : `${topic.levels.length} ${topic.levels.length === 1 ? 'level' : 'levels'}`
  const bestScore = props.historySummary.bestScoreByTopic[topic.id]
  const levelSummary =
    bestScore !== undefined ? `${baseSummary} · Best ${bestScore}%` : baseSummary

  return h.keyed('li')(
    topic.id,
    [h.Class('flex')],
    [
      h.article(
        [
          h.Class(
            `group flex flex-1 flex-col overflow-hidden rounded-xl border bg-surface transition-[border-color,transform] duration-150 hover:-translate-y-0.5 ${inMix ? 'border-accent ring-1 ring-accent/25' : 'border-line hover:border-accent/70'}`,
          ),
        ],
        [
          h.a(
            [
              h.Href(levelUrl(topic, launchLevel)),
              h.Class(
                'flex flex-1 flex-col text-ink focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent',
              ),
            ],
            [
              samplePreviewView(topic, h),
              h.div(
                [h.Class('flex flex-1 flex-col gap-1 px-3.5 pt-3 pb-2')],
                [
                  h.span(
                    [
                      h.Class(
                        'font-display text-[15px] leading-snug font-semibold text-ink transition-colors duration-150 group-hover:text-accent',
                      ),
                    ],
                    [topic.title],
                  ),
                ],
              ),
            ],
          ),
          h.div(
            [
              h.Class(
                'flex items-center justify-between gap-2 px-3.5 pb-2.5 pt-0.5 text-xs text-muted',
              ),
            ],
            [
              h.span([h.Class('tabular-nums')], [levelSummary]),
              props.mode === 'page'
                ? h.button(
                    [
                      h.Type('button'),
                      h.AriaPressed(inMix ? 'true' : 'false'),
                      h.AriaLabel(
                        inMix
                          ? `Remove ${topic.title} from mixed sheet`
                          : `Add ${topic.title} to mixed sheet`,
                      ),
                      h.OnClick(props.onToggleMixTopic(topic.id)),
                      h.Class(
                        `inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 text-[11px] font-semibold transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${inMix ? 'bg-accent text-on-accent' : 'text-muted hover:bg-ground hover:text-accent'}`,
                      ),
                    ],
                    [
                      iconView(inMix ? 'check' : 'plus', h),
                      inMix ? 'In mix' : 'Mix',
                    ],
                  )
                : h.span(
                    [
                      h.Class(
                        'inline-flex items-center gap-0.5 text-[11px] font-medium text-accent',
                      ),
                    ],
                    ['Open', iconView('chevronRight', h)],
                  ),
            ],
          ),
        ],
      ),
    ],
  )
}

const comingSoonTileView = <Message>(
  topic: Catalog.PlannedTopic,
  h: HtmlBuilder<Message>,
): Html =>
  h.keyed('li')(
    `soon/${topic.title}`,
    [h.Class('flex')],
    [
      h.div(
        [
          h.Class(
            'flex flex-1 cursor-not-allowed flex-col gap-1.5 rounded-xl border border-dashed border-edge bg-surface/60 p-4 text-muted',
          ),
        ],
        [
          h.span(
            [
              h.Class(
                'font-display text-[15px] leading-snug font-semibold text-ink/75',
              ),
            ],
            [topic.title],
          ),
          h.span(
            [h.Class('line-clamp-2 text-xs leading-relaxed')],
            [topic.description],
          ),
          h.span(
            [
              h.Class(
                'mt-auto flex items-center gap-2 pt-2 text-xs text-muted tabular-nums',
              ),
            ],
            [
              topic.grades,
              h.span([h.AriaHidden(true)], ['·']),
              h.span([h.Class('font-medium')], ['Coming soon']),
            ],
          ),
        ],
      ),
    ],
  )

const matItemTileView = <Message>(
  props: MainMatProps<Message>,
  item: Catalog.LibraryItem,
  h: HtmlBuilder<Message>,
): Html =>
  item._tag === 'Ready'
    ? exerciseTileView(props, item.topic, h)
    : comingSoonTileView(item.topic, h)

const comingSoonSwitchView = <Message>(
  props: MainMatProps<Message>,
  h: HtmlBuilder<Message>,
): Html =>
  h.button(
    [
      h.Type('button'),
      h.Role('switch'),
      h.AriaChecked(props.comingSoonShown),
      h.OnClick(props.onToggleComingSoon),
      h.Class(
        'inline-flex min-h-9 w-fit shrink-0 cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-xl text-xs font-medium text-muted transition-colors duration-150 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
      ),
    ],
    [
      h.span(
        [
          h.AriaHidden(true),
          h.Class(
            `relative inline-flex h-5 w-9 shrink-0 rounded-full border-[1.5px] transition-colors duration-150 ${props.comingSoonShown ? 'border-accent bg-accent' : 'border-edge bg-surface'}`,
          ),
        ],
        [
          h.span([
            h.Class(
              `absolute top-[2px] size-[13px] rounded-full transition-transform duration-150 ${props.comingSoonShown ? 'translate-x-[17px] bg-on-accent' : 'translate-x-[2px] bg-field'}`,
            ),
          ]),
        ],
      ),
      'Show coming soon',
    ],
  )

/** Clickable visual tile on the Main Mat representing one math topic section. */
const matSectionTileView = <Message>(
  props: MainMatProps<Message>,
  strand: Catalog.Strand,
  h: HtmlBuilder<Message>,
): Html => {
  const visual = STRAND_VISUALS[strand.title]
  const subNames = Array.take(
    Array.map(strand.subStrands, sub => sub.title),
    3,
  )

  const artTransition =
    props.mode === 'page' ? strandArtTransitionClass(strand.title) : ''
  const titleTransition =
    props.mode === 'page' ? strandTitleTransitionClass(strand.title) : ''

  return h.keyed('button')(
    `mat-tile-${strand.title}`,
    [
      h.Type('button'),
      h.OnClick(props.onSelectStrand(Option.some(strand.title))),
      h.Class(
        'group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface text-left transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-accent/80 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
      ),
    ],
    [
      strandArtworkView(
        strand.title,
        props.mode === 'drawer'
          ? 'aspect-[16/10] w-full border-b border-line'
          : `aspect-[4/3] w-full border-b border-line ${artTransition}`,
        'group-hover:scale-[1.03]',
        h,
      ),
      h.div(
        [h.Class('flex flex-1 flex-col gap-1.5 p-4')],
        [
          h.div(
            [h.Class('flex items-center justify-between gap-2')],
            [
              h.h2(
                [
                  h.Class(
                    `w-fit font-display text-lg leading-snug font-semibold tracking-tight text-ink transition-colors duration-150 group-hover:text-accent sm:text-xl ${titleTransition}`,
                  ),
                ],
                [visual.displayTitle],
              ),
              h.span(
                [
                  h.Class(
                    'shrink-0 text-muted transition-[color,transform] duration-150 group-hover:translate-x-0.5 group-hover:text-accent',
                  ),
                ],
                [iconView('chevronRight', h)],
              ),
            ],
          ),
          h.p(
            [h.Class('text-xs leading-relaxed text-muted')],
            [visual.tagline],
          ),
          h.p(
            [
              h.Class(
                'mt-auto flex flex-wrap items-center gap-x-1.5 gap-y-0.5 pt-2 text-xs font-medium text-muted tabular-nums',
              ),
            ],
            [
              exerciseCountLabel(strand, props.comingSoonShown),
              h.span([h.AriaHidden(true)], ['·']),
              h.span(
                [h.Class('truncate font-normal')],
                [subNames.join(', ')],
              ),
            ],
          ),
        ],
      ),
    ],
  )
}

/** Persistent horizontal section strip inside the Main Mat for 1-click hopping across branches. */
const matSectionTabsView = <Message>(
  props: MainMatProps<Message>,
  h: HtmlBuilder<Message>,
): Html =>
  h.nav(
    [
      h.AriaLabel('Math sections'),
      h.Class('flex items-center gap-1.5 overflow-x-auto pb-0.5'),
    ],
    [
      h.button(
        [
          h.Type('button'),
          h.AriaPressed(Option.isNone(props.maybeStrand) ? 'true' : 'false'),
          h.OnClick(props.onSelectStrand(Option.none())),
          h.Class(
            `inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:text-sm ${Option.isNone(props.maybeStrand) ? 'border-accent bg-accent text-on-accent' : 'border-line bg-surface text-muted hover:border-edge hover:text-ink'}`,
          ),
        ],
        [iconView('grid', h), 'All sections'],
      ),
      ...Array.map(props.strands, strand => {
        const visual = STRAND_VISUALS[strand.title]
        const isSelected = Option.contains(props.maybeStrand, strand.title)
        return h.keyed('button')(
          `mat-tab-${strand.title}`,
          [
            h.Type('button'),
            h.AriaPressed(isSelected ? 'true' : 'false'),
            h.AriaLabel(visual.displayTitle),
            h.OnClick(props.onSelectStrand(Option.some(strand.title))),
            h.Class(
              `inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 text-xs transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:text-sm ${isSelected ? 'border-accent bg-accent font-semibold text-on-accent' : 'border-line bg-surface font-medium text-ink hover:border-accent/60 hover:text-accent'}`,
            ),
          ],
          [
            visual.shortLabel,
            h.span(
              [
                h.Class(
                  `font-mono text-[11px] tabular-nums ${isSelected ? 'text-on-accent/80' : 'text-muted'}`,
                ),
              ],
              [`${strand.readyCount + strand.comingSoonCount}`],
            ),
          ],
        )
      }),
    ],
  )

/** Drill-down inside a chosen section tile: strand visual header, inner sub-section tabs, and exercise tiles. */
const matDrillDownView = <Message>(
  props: MainMatProps<Message>,
  strand: Catalog.Strand,
  h: HtmlBuilder<Message>,
): Html => {
  const visual = STRAND_VISUALS[strand.title]
  const hasMultipleSubStrands = strand.subStrands.length > 1
  const activeSubStrand = Option.flatMap(props.maybeSubStrand, selected =>
    Array.findFirst(strand.subStrands, sub => sub.title === selected),
  )

  const itemsToDisplay: ReadonlyArray<Catalog.LibraryItem> = Option.match(
    activeSubStrand,
    {
      onSome: sub => sub.items,
      onNone: () => Array.flatMap(strand.subStrands, sub => sub.items),
    },
  )

  const artTransition =
    props.mode === 'page' ? strandArtTransitionClass(strand.title) : ''
  const titleTransition =
    props.mode === 'page' ? strandTitleTransitionClass(strand.title) : ''
  const stageTransition =
    props.mode === 'page' ? 'vt-mat-stage' : 'vt-drawer-stage'

  return h.div(
    [h.Class('flex flex-col gap-5')],
    [
      h.div(
        [
          h.Class(
            'flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:gap-5',
          ),
        ],
        [
          strandArtworkView(
            strand.title,
            `aspect-[4/3] w-full shrink-0 rounded-xl border border-line sm:w-40 ${artTransition}`,
            '',
            h,
          ),
          h.div(
            [h.Class('flex min-w-0 flex-1 flex-col gap-1.5')],
            [
              h.div(
                [h.Class('flex flex-wrap items-baseline justify-between gap-2')],
                [
                  h.h1(
                    [
                      h.Class(
                        `w-fit font-display text-2xl font-semibold tracking-tight text-ink sm:text-[28px] ${titleTransition}`,
                      ),
                    ],
                    [visual.displayTitle],
                  ),
                  h.span(
                    [h.Class('text-xs font-medium text-muted tabular-nums')],
                    [exerciseCountLabel(strand, props.comingSoonShown)],
                  ),
                ],
              ),
              h.p(
                [h.Class('text-xs leading-relaxed text-muted sm:text-sm')],
                [visual.tagline],
              ),
              hasMultipleSubStrands
                ? h.div(
                    [
                      h.Role('group'),
                      h.AriaLabel(`${visual.displayTitle} topics`),
                      h.Class('flex flex-wrap items-center gap-1.5 pt-1.5'),
                    ],
                    [
                      h.button(
                        [
                          h.Type('button'),
                          h.AriaPressed(
                            Option.isNone(activeSubStrand) ? 'true' : 'false',
                          ),
                          h.OnClick(props.onSelectSubStrand(Option.none())),
                          h.Class(
                            `inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${Option.isNone(activeSubStrand) ? 'border-accent bg-accent-soft font-semibold text-accent' : 'border-line bg-paper text-muted hover:border-edge hover:text-ink'}`,
                          ),
                        ],
                        ['All'],
                      ),
                      ...Array.map(strand.subStrands, sub => {
                        const isSubActive = Option.exists(
                          activeSubStrand,
                          current => current.title === sub.title,
                        )
                        return h.keyed('button')(
                          `sub-${sub.title}`,
                          [
                            h.Type('button'),
                            h.AriaPressed(isSubActive ? 'true' : 'false'),
                            h.OnClick(
                              props.onSelectSubStrand(Option.some(sub.title)),
                            ),
                            h.Class(
                              `inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${isSubActive ? 'border-accent bg-accent-soft font-semibold text-accent' : 'border-line bg-paper text-muted hover:border-edge hover:text-ink'}`,
                            ),
                          ],
                          [
                            sub.title,
                            h.span(
                              [
                                h.Class(
                                  'font-mono text-[11px] opacity-75 tabular-nums',
                                ),
                              ],
                              [`${sub.items.length}`],
                            ),
                          ],
                        )
                      }),
                    ],
                  )
                : h.empty,
              strand.title === 'Statistics and probability'
                ? h.div(
                    [
                      h.Class(
                        'mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line/80 pt-2.5',
                      ),
                    ],
                    [
                      h.span(
                        [
                          h.Id('mat-stats-difficulty-label'),
                          h.Class('text-xs font-semibold text-muted'),
                        ],
                        ['Difficulty'],
                      ),
                      h.div(
                        [
                          h.Role('group'),
                          h.AriaLabelledBy('mat-stats-difficulty-label'),
                          h.Class(
                            'inline-flex gap-1 rounded-[10px] border border-line bg-paper p-0.5',
                          ),
                        ],
                        Difficulty.DIFFICULTY_ORDER.map(tier => {
                          const isSelected = props.statsDifficulty === tier
                          return h.keyed('button')(
                            `stats-diff-${tier}`,
                            [
                              h.Type('button'),
                              h.AriaPressed(isSelected ? 'true' : 'false'),
                              h.OnClick(props.onSelectStatsDifficulty(tier)),
                              h.Class(
                                `inline-flex h-7 shrink-0 items-center justify-center whitespace-nowrap rounded-lg px-2.5 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${isSelected ? 'bg-accent font-semibold text-on-accent' : 'text-muted hover:text-ink'}`,
                              ),
                            ],
                            [tier],
                          )
                        }),
                      ),
                      h.span(
                        [h.Class('text-xs text-muted')],
                        [Difficulty.DIFFICULTY_DESCRIPTIONS[props.statsDifficulty]],
                      ),
                    ],
                  )
                : h.empty,
            ],
          ),
        ],
      ),
      h.ul(
        [
          h.Class(
            `grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4 ${stageTransition}`,
          ),
        ],
        Array.map(itemsToDisplay, item => matItemTileView(props, item, h)),
      ),
    ],
  )
}

const matSearchResultsView = <Message>(
  props: MainMatProps<Message>,
  h: HtmlBuilder<Message>,
): Html => {
  const searched = Catalog.searchLibrary(props.searchText)
  const matches = props.comingSoonShown
    ? searched
    : Array.filter(searched, item => item._tag === 'Ready')
  const trimmed = props.searchText.trim()

  return h.div(
    [h.Class('flex flex-col gap-4')],
    [
      h.div(
        [h.Class('flex flex-wrap items-baseline justify-between gap-2')],
        [
          h.h1(
            [
              h.Class(
                'font-display text-xl font-semibold tracking-tight text-ink sm:text-2xl',
              ),
            ],
            [`Results for “${trimmed}”`],
          ),
          h.span(
            [h.Class('text-xs font-medium text-muted tabular-nums')],
            [
              `${matches.length} ${matches.length === 1 ? 'exercise' : 'exercises'}`,
            ],
          ),
        ],
      ),
      matches.length > 0
        ? h.ul(
            [
              h.Class(
                'grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4',
              ),
            ],
            Array.map(matches, item => matItemTileView(props, item, h)),
          )
        : h.div(
            [
              h.Class(
                'flex flex-col items-start gap-3 rounded-xl border border-line bg-surface px-6 py-7',
              ),
              h.AriaLive('polite'),
            ],
            [
              h.p(
                [h.Class('text-sm text-muted')],
                [`No exercises match “${trimmed}”.`],
              ),
              h.button(
                [
                  h.Type('button'),
                  h.OnClick(props.onClearSearch),
                  h.Class(
                    'text-sm font-semibold text-accent hover:underline cursor-pointer',
                  ),
                ],
                ['Clear search'],
              ),
            ],
          ),
    ],
  )
}

const sessionReplayUrl = (session: History.SessionRecord): string =>
  worksheetRouter({
    topicId: session.topicId,
    level: session.level,
    count: Option.some(session.total),
    seed: Option.some(session.seed),
  })

const sessionFreshUrl = (session: History.SessionRecord): string =>
  worksheetRouter({
    topicId: session.topicId,
    level: session.level,
    count: Option.none(),
    seed: Option.none(),
  })

const progressStripView = <Message>(
  props: MainMatProps<Message>,
  h: HtmlBuilder<Message>,
): Html => {
  const { historySummary } = props
  if (props.mode !== 'page' || historySummary.totalSessions === 0) {
    return h.empty
  }

  const sessionsText = `${historySummary.totalSessions} ${historySummary.totalSessions === 1 ? 'session' : 'sessions'}`
  const streakText =
    historySummary.currentStreakDays > 0
      ? `${historySummary.currentStreakDays}-day streak`
      : ''
  const visibleRecent = historySummary.recentSessions.slice(0, 3)

  return h.section(
    [
      h.AriaLabel('Your progress'),
      h.Class(
        'flex flex-col gap-2.5 rounded-2xl border border-line bg-surface px-4 py-3.5 sm:px-5',
      ),
    ],
    [
      h.div(
        [h.Class('flex flex-wrap items-center justify-between gap-x-4 gap-y-2')],
        [
          h.div(
            [h.Class('flex flex-wrap items-baseline gap-x-2.5 gap-y-1 text-sm')],
            [
              h.span(
                [h.Class('font-display font-semibold text-ink')],
                ['Your progress'],
              ),
              h.span([h.AriaHidden(true), h.Class('text-muted')], ['·']),
              h.span(
                [h.Class('font-mono text-xs font-medium text-muted tabular-nums')],
                [sessionsText],
              ),
              streakText !== ''
                ? h.span(
                    [h.Class('inline-flex items-baseline gap-2.5')],
                    [
                      h.span([h.AriaHidden(true), h.Class('text-muted')], ['·']),
                      h.span(
                        [
                          h.Class(
                            'font-mono text-xs font-semibold text-good tabular-nums',
                          ),
                        ],
                        [streakText],
                      ),
                    ],
                  )
                : h.empty,
            ],
          ),
          h.div(
            [h.Class('flex flex-wrap items-center gap-3 text-xs')],
            [
              Option.match(historySummary.lastSession, {
                onNone: () => h.empty,
                onSome: last =>
                  h.a(
                    [
                      h.Href(sessionFreshUrl(last)),
                      h.Class(
                        'font-semibold text-accent hover:underline whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                      ),
                    ],
                    ['Practice again'],
                  ),
              }),
              props.clearHistoryConfirming
                ? h.span(
                    [h.Class('inline-flex items-center gap-2 text-muted')],
                    [
                      h.span([], ['Clear all?']),
                      h.button(
                        [
                          h.Type('button'),
                          h.OnClick(props.onConfirmClearHistory),
                          h.Class(
                            'font-semibold text-bad hover:underline cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                          ),
                        ],
                        ['Confirm'],
                      ),
                      h.button(
                        [
                          h.Type('button'),
                          h.OnClick(props.onCancelClearHistory),
                          h.Class(
                            'font-medium text-muted hover:text-ink cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                          ),
                        ],
                        ['Cancel'],
                      ),
                    ],
                  )
                : h.button(
                    [
                      h.Type('button'),
                      h.OnClick(props.onClickClearHistory),
                      h.Class(
                        'font-medium text-muted hover:text-bad cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                      ),
                    ],
                    ['Clear history'],
                  ),
            ],
          ),
        ],
      ),
      visibleRecent.length > 0
        ? h.div(
            [
              h.Class(
                'flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line/70 pt-2 text-xs text-muted',
              ),
            ],
            [
              h.span([h.Class('font-medium text-ink/70')], ['Recent:']),
              ...Array.map(visibleRecent, (session, idx) =>
                h.keyed('span')(
                  `recent-${session.id}`,
                  [h.Class('inline-flex items-center gap-3')],
                  [
                    idx > 0
                      ? h.span([h.AriaHidden(true), h.Class('text-line')], ['|'])
                      : h.empty,
                    h.a(
                      [
                        h.Href(sessionReplayUrl(session)),
                        h.Class(
                          'font-medium text-ink hover:text-accent hover:underline tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                        ),
                      ],
                      [
                        `${session.topicTitle} · L${session.level} · ${session.correct}/${session.total}`,
                      ],
                    ),
                  ],
                ),
              ),
            ],
          )
        : h.empty,
    ],
  )
}

/** Centralized Main Mat navigation component: clickable visual math-section tiles
 *  on a tactile drafting mat that drill down smoothly into sub-sections and exercises. */
export const mainMatView = <Message>(
  props: MainMatProps<Message>,
  h: HtmlBuilder<Message>,
): Html => {
  const isSearching = props.searchText.trim() !== ''
  const selectedStrand = Option.flatMap(props.maybeStrand, chosen =>
    Array.findFirst(props.strands, strand => strand.title === chosen),
  )

  const matHeader = h.div(
    [
      h.Class(
        'flex flex-wrap items-center justify-between gap-3 border-b border-line/80 pb-4',
      ),
    ],
    [
      h.div(
        [h.Class('flex flex-col gap-0.5')],
        [
          Option.isNone(selectedStrand) && !isSearching
            ? h.h1(
                [
                  h.Class(
                    props.mode === 'drawer'
                      ? 'font-display text-2xl font-semibold tracking-tight text-ink'
                      : 'font-display text-3xl leading-tight font-semibold tracking-tight text-balance text-ink sm:text-[34px]',
                  ),
                ],
                ['Choose a branch of math'],
              )
            : h.div(
                [h.Class('flex items-center gap-2 text-xs font-medium text-muted')],
                [
                  h.button(
                    [
                      h.Type('button'),
                      h.OnClick(props.onSelectStrand(Option.none())),
                      h.Class(
                        'inline-flex items-center gap-1 text-accent hover:underline cursor-pointer',
                      ),
                    ],
                    [iconView('grid', h), 'Main mat'],
                  ),
                  Option.match(selectedStrand, {
                    onNone: () => h.empty,
                    onSome: strand =>
                      h.span(
                        [h.Class('inline-flex items-center gap-2')],
                        [
                          h.span([h.AriaHidden(true)], ['/']),
                          h.span(
                            [h.Class('text-ink')],
                            [STRAND_VISUALS[strand.title].displayTitle],
                          ),
                        ],
                      ),
                  }),
                ],
              ),
          Option.isNone(selectedStrand) && !isSearching
            ? h.p(
                [h.Class('text-xs text-muted sm:text-sm')],
                [
                  'Tap any tile on the mat to open its topic groups and exercises.',
                ],
              )
            : h.empty,
        ],
      ),
      h.div(
        [h.Class('flex items-center gap-3')],
        [
          comingSoonSwitchView(props, h),
          props.onCloseDrawer !== undefined
            ? h.button(
                [
                  h.Type('button'),
                  h.AriaLabel('Close math mat'),
                  h.OnClick(props.onCloseDrawer),
                  h.Class(
                    'inline-flex h-9 items-center gap-1.5 rounded-xl border border-edge bg-surface px-3 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                  ),
                ],
                [iconView('cross', h), 'Close'],
              )
            : h.empty,
        ],
      ),
    ],
  )

  return h.section(
    [
      h.Role('region'),
      h.AriaLabel('Math navigation mat'),
      h.Class(
        'drafting-mat flex flex-col gap-5 rounded-3xl border border-line p-4 sm:p-6',
      ),
    ],
    [
      matHeader,
      Option.isNone(selectedStrand) && !isSearching
        ? progressStripView(props, h)
        : h.empty,
      Option.isSome(selectedStrand) || isSearching
        ? matSectionTabsView(props, h)
        : h.empty,
      isSearching
        ? matSearchResultsView(props, h)
        : Option.match(selectedStrand, {
            onSome: strand => matDrillDownView(props, strand, h),
            onNone: () =>
              h.div(
                [
                  h.Class(
                    `grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 sm:gap-5 ${props.mode === 'page' ? 'vt-mat-stage' : 'vt-drawer-stage'}`,
                  ),
                ],
                Array.map(props.strands, strand =>
                  matSectionTileView(props, strand, h),
                ),
              ),
          }),
    ],
  )
}
