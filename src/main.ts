import { Array, Effect, Match, Option, Schema } from 'effect'
import { Command, Runtime, Update } from 'foldkit'
import type { Document, Html, HtmlBuilder } from 'foldkit/html'
import { defineMessageUnion } from 'foldkit/message'
import { UrlRequest, load, pushUrl } from 'foldkit/navigation'
import { Transition } from 'foldkit/route'
import { modifyFields } from 'foldkit/struct'
import { Url, toString as urlToString } from 'foldkit/url'

import { Catalog, Problem, Strand, type Topic } from './core'
import { Worksheet } from './page'
import {
  AppRoute,
  libraryRouter,
  mixedWorksheetRouter,
  urlToAppRoute,
  worksheetRouter,
} from './route'
import {
  blankView,
  iconView,
  proseView,
  tableView,
  tokensView,
} from './view/math'
import { STRAND_VISUALS } from './view/strand-art'

export { AppRoute } from './route'

// MODEL

/** Whether the library also lists the topics that have no levels yet. */
const ComingSoon = Schema.Literals(['Hidden', 'Shown'])
const MixBuilder = Schema.Literals(['Closed', 'Open'])
type MixBuilder = typeof MixBuilder.Type

export const Model = Schema.Struct({
  route: AppRoute,
  searchText: Schema.String,
  maybeStrand: Schema.Option(Strand),
  maybeSubStrand: Schema.Option(Schema.String).pipe(
    Schema.withConstructorDefault(
      Effect.succeed<Option.Option<string>>(Option.none()),
    ),
  ),
  comingSoon: ComingSoon,
  mixBuilder: MixBuilder.pipe(
    Schema.withConstructorDefault(Effect.succeed<MixBuilder>('Closed')),
  ),
  mixDraft: Schema.Array(Catalog.MixedItem).pipe(
    Schema.withConstructorDefault(
      Effect.succeed<ReadonlyArray<Catalog.MixedItem>>([]),
    ),
  ),
  worksheetPage: Worksheet.Model,
})

export type Model = typeof Model.Type

// MESSAGE

export const Message = defineMessageUnion({
  CompletedNavigateInternal: {},
  CompletedLoadExternal: {},
  ClickedLink: { request: UrlRequest },
  ChangedUrl: { url: Url },
  UpdatedSearchText: { value: Schema.String },
  SelectedStrand: { maybeStrand: Schema.Option(Strand) },
  SelectedSubStrand: { maybeSubStrand: Schema.Option(Schema.String) },
  ClickedToggleComingSoon: {},
  ClickedToggleMixBuilder: {},
  ClickedAddToMix: { topicId: Schema.String },
  SelectedMixItemLevel: { topicId: Schema.String, level: Schema.Number },
  ChangedMixItemCount: { topicId: Schema.String, delta: Schema.Number },
  ClickedRemoveFromMix: { topicId: Schema.String },
  ClickedClearMix: {},
  GotWorksheetMessage: { message: Worksheet.Message },
})

export type Message = typeof Message.Type

// INIT

export const init: Runtime.RoutingApplicationInit<Model, Message> = (
  url: Url,
) => {
  const route = urlToAppRoute(url)

  const worksheetInit = Match.value(route).pipe(
    Match.tag('Worksheet', worksheetRoute => Worksheet.init(worksheetRoute)),
    Match.tag('MixedWorksheet', mixedRoute => Worksheet.initMixed(mixedRoute)),
    Match.orElse((): Worksheet.UpdateReturn => ({
      model: Worksheet.initialModel,
    })),
  )

  return Update.foldChildInit(worksheetInit, {
    toParentModel: worksheetPage => ({
      route,
      searchText: '',
      maybeStrand: Option.none(),
      maybeSubStrand: Option.none(),
      comingSoon: 'Hidden',
      mixBuilder: 'Closed',
      mixDraft: [],
      worksheetPage,
    }),
    toParentMessage: message => Message.GotWorksheetMessage({ message }),
  })
}

// COMMAND

export const NavigateInternal = Command.define('NavigateInternal', {
  args: { url: Schema.String },
  messages: [Message.CompletedNavigateInternal],
  execute: ({ url }) =>
    pushUrl(url).pipe(Effect.as(Message.CompletedNavigateInternal())),
})

const LoadExternal = Command.define('LoadExternal', {
  args: { href: Schema.String },
  messages: [Message.CompletedLoadExternal],
  execute: ({ href }) =>
    load(href).pipe(Effect.as(Message.CompletedLoadExternal())),
})

// UPDATE

type UpdateReturn = Update.Return<Model, Message>
type Step = Update.Step<Model, Message>

const foldWorksheetEntry = <Input>(
  update: (
    worksheetPage: Worksheet.Model,
    input: Input,
  ) => Worksheet.UpdateReturn,
): Update.Fold<Model, Message, Input> =>
  Update.foldChild({
    update,
    read: model => Option.some(model.worksheetPage),
    write: (model, nextWorksheetPage) =>
      modifyFields(model, { worksheetPage: () => nextWorksheetPage }),
    toParentMessage: message => Message.GotWorksheetMessage({ message }),
  })

const foldWorksheet = foldWorksheetEntry(Worksheet.update)

const foldWorksheetRouteChanged = foldWorksheetEntry(
  Worksheet.informRouteChanged,
)

const foldMixedRouteChanged = foldWorksheetEntry(
  Worksheet.informMixedRouteChanged,
)

const setRoute =
  (nextRoute: AppRoute): Step =>
  model => ({ model: modifyFields(model, { route: () => nextRoute }) })

const keepModel: Step = model => ({ model })

const totalMixQuestions = (items: ReadonlyArray<Catalog.MixedItem>): number =>
  Array.reduce(items, 0, (sum, item) => sum + item.count)

const DEFAULT_MIX_SLICE = 4

export const update = (model: Model, message: Message) =>
  Message.match<UpdateReturn>(message, {
    CompletedNavigateInternal: () => ({ model }),
    CompletedLoadExternal: () => ({ model }),

    ClickedLink: ({ request }) =>
      UrlRequest.match<UpdateReturn>(request, {
        Internal: ({ url }) => ({
          model,
          commands: [NavigateInternal({ url: urlToString(url) })],
        }),
        External: ({ href }) => ({
          model,
          commands: [LoadExternal({ href })],
        }),
      }),

    ChangedUrl: ({ url }) => {
      const nextRoute = urlToAppRoute(url)

      const transition = Transition.make(model.route, nextRoute)
      const informWorksheetRoute = Transition.matchOrElse<Step>()(
        transition,
        'Worksheet',
        {
          Entered: worksheetRoute => foldWorksheetRouteChanged(worksheetRoute),
          Stayed: ({ nextRoute: stayedRoute }) =>
            foldWorksheetRouteChanged(stayedRoute),
        },
        () => keepModel,
      )
      const informMixedRoute = Transition.matchOrElse<Step>()(
        transition,
        'MixedWorksheet',
        {
          Entered: mixedRoute => foldMixedRouteChanged(mixedRoute),
          Stayed: ({ nextRoute: stayedRoute }) =>
            foldMixedRouteChanged(stayedRoute),
        },
        () => keepModel,
      )

      return Update.combine(model, [
        setRoute(nextRoute),
        informWorksheetRoute,
        informMixedRoute,
      ])
    },

    UpdatedSearchText: ({ value }) => ({
      model: modifyFields(model, { searchText: () => value }),
    }),

    SelectedStrand: ({ maybeStrand }) => ({
      model: modifyFields(model, {
        maybeStrand: () => maybeStrand,
        maybeSubStrand: () => Option.none(),
        searchText: () => '',
      }),
    }),

    SelectedSubStrand: ({ maybeSubStrand }) => ({
      model: modifyFields(model, {
        maybeSubStrand: () => maybeSubStrand,
      }),
    }),

    ClickedToggleComingSoon: () => {
      const nextComingSoon =
        model.comingSoon === 'Shown' ? 'Hidden' : 'Shown'
      const shouldResetStrand =
        nextComingSoon === 'Hidden' &&
        Option.contains(model.maybeStrand, 'Mechanics')

      return {
        model: modifyFields(model, {
          comingSoon: () => nextComingSoon,
          maybeStrand: current => (shouldResetStrand ? Option.none() : current),
          maybeSubStrand: current =>
            shouldResetStrand ? Option.none() : current,
        }),
      }
    },

    ClickedToggleMixBuilder: () => ({
      model: modifyFields(model, {
        mixBuilder: current => (current === 'Open' ? 'Closed' : 'Open'),
      }),
    }),

    ClickedAddToMix: ({ topicId }) => {
      const exists = Array.some(
        model.mixDraft,
        item => item.topicId === topicId,
      )
      if (exists) {
        return {
          model: modifyFields(model, {
            mixBuilder: (): MixBuilder => 'Open',
            mixDraft: items =>
              Array.filter(items, item => item.topicId !== topicId),
          }),
        }
      }
      const remaining = Catalog.MAX_QUESTIONS - totalMixQuestions(model.mixDraft)
      if (remaining <= 0) {
        return {
          model: modifyFields(model, { mixBuilder: (): MixBuilder => 'Open' }),
        }
      }
      const nextCount = Math.min(DEFAULT_MIX_SLICE, remaining)
      return {
        model: modifyFields(model, {
          mixBuilder: (): MixBuilder => 'Open',
          mixDraft: items => [...items, { topicId, level: 1, count: nextCount }],
        }),
      }
    },

    SelectedMixItemLevel: ({ topicId, level }) => ({
      model: modifyFields(model, {
        mixDraft: items =>
          Array.map(items, item =>
            item.topicId === topicId ? { ...item, level } : item,
          ),
      }),
    }),

    ChangedMixItemCount: ({ topicId, delta }) => {
      const currentTotal = totalMixQuestions(model.mixDraft)
      return {
        model: modifyFields(model, {
          mixDraft: items =>
            Array.map(items, item => {
              if (item.topicId !== topicId) {
                return item
              }
              const maxAllowed = Math.min(
                20,
                Catalog.MAX_QUESTIONS - (currentTotal - item.count),
              )
              const nextCount = Math.max(
                1,
                Math.min(maxAllowed, item.count + delta),
              )
              return { ...item, count: nextCount }
            }),
        }),
      }
    },

    ClickedRemoveFromMix: ({ topicId }) => ({
      model: modifyFields(model, {
        mixDraft: items =>
          Array.filter(items, item => item.topicId !== topicId),
      }),
    }),

    ClickedClearMix: () => ({
      model: modifyFields(model, { mixDraft: () => [] }),
    }),

    GotWorksheetMessage: ({ message: worksheetMessage }) =>
      foldWorksheet(model, worksheetMessage),
  })

// VIEW

const logoView = (h: HtmlBuilder<Message>): Html =>
  h.a(
    [
      h.Href(libraryRouter()),
      h.Class(
        'flex min-h-10 shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
      ),
    ],
    [
      h.img([
        h.Src('/logo.jpg'),
        h.Alt(''),
        h.AriaHidden(true),
        h.Width('32'),
        h.Height('32'),
        h.Class(
          'size-8 shrink-0 rounded-lg border border-line object-cover',
        ),
      ]),
      h.span(
        [h.Class('font-display text-lg font-semibold tracking-tight')],
        ['Math Exercise Generator'],
      ),
    ],
  )

const searchView = (searchText: string, h: HtmlBuilder<Message>): Html =>
  h.search(
    [
      h.Class(
        'flex h-10 w-full max-w-[360px] items-center gap-2 rounded-xl border border-edge bg-ground px-3 text-muted transition-colors duration-150 focus-within:border-accent focus-within:bg-surface focus-within:ring-2 focus-within:ring-accent/15',
      ),
    ],
    [
      iconView('search', h),
      h.label([h.For('topic-search'), h.Class('sr-only')], ['Search topics']),
      h.input([
        h.Id('topic-search'),
        h.Type('search'),
        h.Value(searchText),
        h.Placeholder('Search exercises…'),
        h.Autocomplete('off'),
        h.OnInput(value => Message.UpdatedSearchText({ value })),
        h.Class(
          'min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-muted/75 outline-none',
        ),
      ]),
      searchText.trim() !== ''
        ? h.button(
            [
              h.Type('button'),
              h.AriaLabel('Clear search'),
              h.OnClick(Message.UpdatedSearchText({ value: '' })),
              h.Class(
                'flex size-6 shrink-0 items-center justify-center rounded-md text-muted transition-colors duration-150 hover:bg-line/60 hover:text-ink cursor-pointer focus-visible:outline-2 focus-visible:outline-accent',
              ),
            ],
            [iconView('cross', h)],
          )
        : h.empty,
    ],
  )

const headerView = (model: Model, h: HtmlBuilder<Message>): Html => {
  const mixCount = model.mixDraft.length
  const isLibrary = model.route._tag === 'Library'

  return h.header(
    [
      h.Class(
        'sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur-sm print:hidden',
      ),
    ],
    [
      h.div(
        [
          h.Class(
            'mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-4 py-2.5 sm:gap-8 sm:px-8',
          ),
        ],
        [
          logoView(h),
          isLibrary ? searchView(model.searchText, h) : h.empty,
          isLibrary
            ? h.button(
                [
                  h.Type('button'),
                  h.AriaPressed(
                    model.mixBuilder === 'Open' ? 'true' : 'false',
                  ),
                  h.OnClick(Message.ClickedToggleMixBuilder()),
                  h.Class(
                    `inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border px-3.5 text-sm font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${model.mixBuilder === 'Open' || mixCount > 0 ? 'border-accent bg-accent-soft text-accent' : 'border-edge bg-surface text-ink hover:border-accent hover:text-accent'}`,
                  ),
                ],
                [
                  iconView('layers', h),
                  mixCount > 0 ? `Mix (${mixCount})` : 'Build mixed sheet',
                ],
              )
            : h.a(
                [
                  h.Href(libraryRouter()),
                  h.Class(
                    'inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap text-sm font-medium text-muted transition-colors duration-150 hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                  ),
                ],
                [iconView('chevronLeft', h), 'All topics'],
              ),
        ],
      ),
    ],
  )
}

const levelUrl = (topic: Topic, level: number): string =>
  worksheetRouter({
    topicId: topic.id,
    level,
    count: Option.none(),
    seed: Option.none(),
  })

const mixedSheetUrl = (items: ReadonlyArray<Catalog.MixedItem>): string =>
  mixedWorksheetRouter({
    items: Option.some(Catalog.encodeMixedItems(items)),
    seed: Option.none(),
  })

const tableSamplePreviewView = (
  rows: ReadonlyArray<ReadonlyArray<Problem.Cell>>,
  h: HtmlBuilder<Message>,
): Html =>
  h.div(
    [
      h.AriaHidden(true),
      h.Class(
        'graph-paper flex h-[104px] items-center justify-center border-b border-line px-3',
      ),
    ],
    [tableView(rows, blankView(h), h)],
  )

const textSamplePreviewView = (topic: Topic, h: HtmlBuilder<Message>): Html => {
  if (Problem.isProse(topic.sample)) {
    return h.div(
      [
        h.AriaHidden(true),
        h.Class(
          'graph-paper flex h-[104px] items-center border-b border-line px-4',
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
        'graph-paper flex h-[104px] items-center justify-center gap-2 border-b border-line px-3 font-math text-[22px] font-medium text-ink tabular-nums',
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

const diagramSamplePreviewView = (
  diagrams: ReadonlyArray<Problem.Token>,
  h: HtmlBuilder<Message>,
): Html =>
  h.div(
    [
      h.AriaHidden(true),
      h.Class(
        'graph-paper flex h-[104px] items-center justify-center overflow-hidden border-b border-line px-4 py-2',
      ),
    ],
    [
      h.div(
        [
          h.Class(
            'flex max-h-[88px] w-full items-center justify-center [&>svg]:max-h-[86px] [&>svg]:w-auto',
          ),
        ],
        tokensView(diagrams, h),
      ),
    ],
  )

const samplePreviewView = (topic: Topic, h: HtmlBuilder<Message>): Html => {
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

const topicCardView = (
  model: Model,
  topic: Topic,
  h: HtmlBuilder<Message>,
): Html => {
  const inMix = Array.some(model.mixDraft, item => item.topicId === topic.id)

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
              h.Href(levelUrl(topic, 1)),
              h.Class(
                'flex flex-1 flex-col text-ink focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent',
              ),
            ],
            [
              samplePreviewView(topic, h),
              h.div(
                [h.Class('flex flex-1 flex-col gap-1 px-4 pt-3 pb-2.5')],
                [
                  h.span(
                    [
                      h.Class(
                        'font-display text-[16px] leading-snug font-semibold text-ink transition-colors duration-150 group-hover:text-accent',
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
                'flex items-center justify-between gap-2 px-4 pb-3 pt-0.5 text-xs text-muted',
              ),
            ],
            [
              h.span(
                [h.Class('tabular-nums')],
                [
                  `${topic.levels.length} ${topic.levels.length === 1 ? 'level' : 'levels'}`,
                ],
              ),
              h.button(
                [
                  h.Type('button'),
                  h.AriaPressed(inMix ? 'true' : 'false'),
                  h.AriaLabel(
                    inMix
                      ? `Remove ${topic.title} from mixed sheet`
                      : `Add ${topic.title} to mixed sheet`,
                  ),
                  h.OnClick(Message.ClickedAddToMix({ topicId: topic.id })),
                  h.Class(
                    `inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 text-[11px] font-semibold transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${inMix ? 'bg-accent text-on-accent' : 'text-muted hover:bg-ground hover:text-accent'}`,
                  ),
                ],
                [iconView(inMix ? 'check' : 'plus', h), inMix ? 'In mix' : 'Mix'],
              ),
            ],
          ),
        ],
      ),
    ],
  )
}

const comingSoonCardView = (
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
            'flex flex-1 cursor-not-allowed flex-col gap-1.5 rounded-xl border border-dashed border-edge bg-surface/50 p-4 text-muted',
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

const libraryItemView = (
  model: Model,
  item: Catalog.LibraryItem,
  h: HtmlBuilder<Message>,
): Html =>
  item._tag === 'Ready'
    ? topicCardView(model, item.topic, h)
    : comingSoonCardView(item.topic, h)

const shownItems = (
  model: Model,
  items: ReadonlyArray<Catalog.LibraryItem>,
): ReadonlyArray<Catalog.LibraryItem> =>
  model.comingSoon === 'Shown'
    ? items
    : Array.filter(items, item => item._tag === 'Ready')

const allVisibleStrands = (model: Model): ReadonlyArray<Catalog.Strand> =>
  Catalog.arrangeLibrary(shownItems(model, Catalog.library))

const exerciseCountLabel = (strand: Catalog.Strand, showSoon: boolean): string =>
  showSoon && strand.comingSoonCount > 0
    ? `${strand.readyCount} ready · ${strand.comingSoonCount} coming soon`
    : `${strand.readyCount} ${strand.readyCount === 1 ? 'exercise' : 'exercises'}`

const strandArtworkView = (
  strand: Strand,
  containerClass: string,
  imgClass: string,
  h: HtmlBuilder<Message>,
): Html => {
  const visual = STRAND_VISUALS[strand]
  return h.div(
    [
      h.Class(
        `relative overflow-hidden bg-paper ${containerClass}`,
      ),
    ],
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

/** Main Hub: one clean, single-viewport grid of math sections with bespoke imagery. */
const strandHubCardView = (
  model: Model,
  strand: Catalog.Strand,
  h: HtmlBuilder<Message>,
): Html => {
  const visual = STRAND_VISUALS[strand.title]
  const subCount = strand.subStrands.length

  return h.keyed('button')(
    strand.title,
    [
      h.Type('button'),
      h.OnClick(
        Message.SelectedStrand({ maybeStrand: Option.some(strand.title) }),
      ),
      h.Class(
        'group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface text-left transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-accent/70 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
      ),
    ],
    [
      strandArtworkView(
        strand.title,
        'aspect-[4/3] w-full border-b border-line',
        'group-hover:scale-[1.03]',
        h,
      ),
      h.div(
        [h.Class('flex flex-1 flex-col gap-1.5 p-4 sm:p-5')],
        [
          h.div(
            [h.Class('flex items-center justify-between gap-2')],
            [
              h.h2(
                [
                  h.Class(
                    'font-display text-xl leading-snug font-semibold tracking-tight text-ink transition-colors duration-150 group-hover:text-accent',
                  ),
                ],
                [strand.title],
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
                'mt-auto flex items-center gap-1.5 pt-2 text-xs font-medium text-muted tabular-nums',
              ),
            ],
            [
              exerciseCountLabel(strand, model.comingSoon === 'Shown'),
              h.span([h.AriaHidden(true)], ['·']),
              `${subCount} ${subCount === 1 ? 'group' : 'groups'}`,
            ],
          ),
        ],
      ),
    ],
  )
}

/** Top horizontal tab strip for switching between math sections with one click. */
const mainTabsView = (
  model: Model,
  strands: ReadonlyArray<Catalog.Strand>,
  h: HtmlBuilder<Message>,
): Html =>
  h.nav(
    [
      h.AriaLabel('Math sections'),
      h.Class(
        'flex items-center gap-1.5 overflow-x-auto pb-1',
      ),
    ],
    [
      h.button(
        [
          h.Type('button'),
          h.AriaPressed(Option.isNone(model.maybeStrand) ? 'true' : 'false'),
          h.OnClick(Message.SelectedStrand({ maybeStrand: Option.none() })),
          h.Class(
            `inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 text-sm font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${Option.isNone(model.maybeStrand) ? 'border-accent bg-accent text-on-accent' : 'border-line bg-surface text-muted hover:border-edge hover:text-ink'}`,
          ),
        ],
        [iconView('grid', h), 'All sections'],
      ),
      ...Array.map(strands, strand => {
        const visual = STRAND_VISUALS[strand.title]
        const isSelected = Option.contains(model.maybeStrand, strand.title)
        return h.keyed('button')(
          `tab-${strand.title}`,
          [
            h.Type('button'),
            h.AriaPressed(isSelected ? 'true' : 'false'),
            h.AriaLabel(strand.title),
            h.OnClick(
              Message.SelectedStrand({
                maybeStrand: Option.some(strand.title),
              }),
            ),
            h.Class(
              `inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border px-3.5 text-sm transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${isSelected ? 'border-accent bg-accent font-semibold text-on-accent' : 'border-line bg-surface font-medium text-ink hover:border-accent/60 hover:text-accent'}`,
            ),
          ],
          [
            visual.shortLabel,
            h.span(
              [
                h.Class(
                  `font-mono text-xs tabular-nums ${isSelected ? 'text-on-accent/80' : 'text-muted'}`,
                ),
              ],
              [`${strand.readyCount + strand.comingSoonCount}`],
            ),
          ],
        )
      }),
    ],
  )

/** Drill-down view for one selected math strand: visual banner + inner sub-topic tabs + exercise grid. */
const strandDetailView = (
  model: Model,
  strand: Catalog.Strand,
  h: HtmlBuilder<Message>,
): Html => {
  const visual = STRAND_VISUALS[strand.title]
  const hasMultipleSubStrands = strand.subStrands.length > 1
  const activeSubStrand = Option.flatMap(model.maybeSubStrand, selected =>
    Array.findFirst(strand.subStrands, sub => sub.title === selected),
  )

  const itemsToDisplay: ReadonlyArray<Catalog.LibraryItem> = Option.match(
    activeSubStrand,
    {
      onSome: sub => sub.items,
      onNone: () => Array.flatMap(strand.subStrands, sub => sub.items),
    },
  )

  return h.div(
    [h.Class('flex flex-col gap-6')],
    [
      h.section(
        [
          h.Class(
            'flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:gap-6 sm:p-5',
          ),
        ],
        [
          strandArtworkView(
            strand.title,
            'aspect-[4/3] w-full shrink-0 rounded-xl border border-line sm:w-44',
            '',
            h,
          ),
          h.div(
            [h.Class('flex min-w-0 flex-1 flex-col gap-2')],
            [
              h.div(
                [h.Class('flex flex-wrap items-baseline justify-between gap-2')],
                [
                  h.h1(
                    [
                      h.Class(
                        'font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl',
                      ),
                    ],
                    [strand.title],
                  ),
                  h.span(
                    [h.Class('text-xs font-medium text-muted tabular-nums')],
                    [exerciseCountLabel(strand, model.comingSoon === 'Shown')],
                  ),
                ],
              ),
              h.p(
                [h.Class('text-sm leading-relaxed text-muted')],
                [visual.tagline],
              ),
              hasMultipleSubStrands
                ? h.div(
                    [
                      h.Role('group'),
                      h.AriaLabel(`${strand.title} topics`),
                      h.Class('flex flex-wrap items-center gap-1.5 pt-1.5'),
                    ],
                    [
                      h.button(
                        [
                          h.Type('button'),
                          h.AriaPressed(
                            Option.isNone(activeSubStrand) ? 'true' : 'false',
                          ),
                          h.OnClick(
                            Message.SelectedSubStrand({
                              maybeSubStrand: Option.none(),
                            }),
                          ),
                          h.Class(
                            `inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${Option.isNone(activeSubStrand) ? 'border-accent bg-accent-soft font-semibold text-accent' : 'border-line bg-paper text-muted hover:border-edge hover:text-ink'}`,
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
                              Message.SelectedSubStrand({
                                maybeSubStrand: Option.some(sub.title),
                              }),
                            ),
                            h.Class(
                              `inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${isSubActive ? 'border-accent bg-accent-soft font-semibold text-accent' : 'border-line bg-paper text-muted hover:border-edge hover:text-ink'}`,
                            ),
                          ],
                          [
                            sub.title,
                            h.span(
                              [h.Class('font-mono text-[11px] opacity-75 tabular-nums')],
                              [`${sub.items.length}`],
                            ),
                          ],
                        )
                      }),
                    ],
                  )
                : h.empty,
            ],
          ),
        ],
      ),
      h.ul(
        [h.Class('grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-4')],
        Array.map(itemsToDisplay, item => libraryItemView(model, item, h)),
      ),
    ],
  )
}

/** Search results view across all strands when the user types in the search box. */
const searchResultsView = (model: Model, h: HtmlBuilder<Message>): Html => {
  const matches = shownItems(model, Catalog.searchLibrary(model.searchText))
  const trimmed = model.searchText.trim()

  return h.div(
    [h.Class('flex flex-col gap-5')],
    [
      h.div(
        [h.Class('flex flex-wrap items-baseline justify-between gap-2')],
        [
          h.h1(
            [h.Class('font-display text-2xl font-semibold tracking-tight text-ink')],
            [`Results for “${trimmed}”`],
          ),
          h.span(
            [h.Class('text-xs font-medium text-muted tabular-nums')],
            [`${matches.length} ${matches.length === 1 ? 'exercise' : 'exercises'}`],
          ),
        ],
      ),
      matches.length > 0
        ? h.ul(
            [
              h.Class(
                'grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-4',
              ),
            ],
            Array.map(matches, item => libraryItemView(model, item, h)),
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
                  h.OnClick(Message.UpdatedSearchText({ value: '' })),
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

const comingSoonSwitchView = (model: Model, h: HtmlBuilder<Message>): Html => {
  const isShown = model.comingSoon === 'Shown'
  return h.button(
    [
      h.Type('button'),
      h.Role('switch'),
      h.AriaChecked(isShown),
      h.OnClick(Message.ClickedToggleComingSoon()),
      h.Class(
        'inline-flex min-h-10 w-fit shrink-0 cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-xl text-xs font-medium text-muted transition-colors duration-150 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
      ),
    ],
    [
      h.span(
        [
          h.AriaHidden(true),
          h.Class(
            `relative inline-flex h-5 w-9 shrink-0 rounded-full border-[1.5px] transition-colors duration-150 ${isShown ? 'border-accent bg-accent' : 'border-edge bg-surface'}`,
          ),
        ],
        [
          h.span([
            h.Class(
              `absolute top-[2px] size-[13px] rounded-full transition-transform duration-150 ${isShown ? 'translate-x-[17px] bg-on-accent' : 'translate-x-[2px] bg-field'}`,
            ),
          ]),
        ],
      ),
      'Show coming soon',
    ],
  )
}

const mixBuilderRowView = (
  item: Catalog.MixedItem,
  h: HtmlBuilder<Message>,
): Html =>
  Option.match(Catalog.findTopic(item.topicId), {
    onNone: () => h.empty,
    onSome: topic =>
      h.keyed('li')(
        item.topicId,
        [
          h.Class(
            'flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-paper px-3.5 py-2.5',
          ),
        ],
        [
          h.div(
            [h.Class('min-w-[180px] flex-1')],
            [
              h.p(
                [h.Class('text-sm font-semibold text-ink')],
                [topic.title],
              ),
              h.p(
                [h.Class('text-xs text-muted')],
                [`${topic.strand} · Level ${item.level}`],
              ),
            ],
          ),
          h.div(
            [h.Class('flex flex-wrap items-center gap-3')],
            [
              h.div(
                [
                  h.Role('group'),
                  h.AriaLabel(`Level for ${topic.title}`),
                  h.Class('flex items-center gap-1'),
                ],
                Array.makeBy(topic.levels.length, index => index + 1).map(
                  level =>
                    h.keyed('button')(
                      `mix-l-${level}`,
                      [
                        h.Type('button'),
                        h.AriaPressed(item.level === level ? 'true' : 'false'),
                        h.OnClick(
                          Message.SelectedMixItemLevel({
                            topicId: item.topicId,
                            level,
                          }),
                        ),
                        h.Class(
                          `flex size-7 items-center justify-center rounded-md border text-xs font-semibold tabular-nums transition-colors duration-150 cursor-pointer ${item.level === level ? 'border-accent bg-accent text-on-accent' : 'border-edge bg-surface text-muted hover:border-accent hover:text-ink'}`,
                        ),
                      ],
                      [`${level}`],
                    ),
                ),
              ),
              h.div(
                [
                  h.Class(
                    'inline-flex items-center gap-1 rounded-lg border border-edge bg-surface p-0.5',
                  ),
                ],
                [
                  h.button(
                    [
                      h.Type('button'),
                      h.AriaLabel(`Fewer questions for ${topic.title}`),
                      h.OnClick(
                        Message.ChangedMixItemCount({
                          topicId: item.topicId,
                          delta: -1,
                        }),
                      ),
                      h.Class(
                        'flex size-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-ground hover:text-ink cursor-pointer',
                      ),
                    ],
                    [iconView('minus', h)],
                  ),
                  h.span(
                    [
                      h.Class(
                        'min-w-7 text-center font-mono text-xs font-semibold text-ink tabular-nums',
                      ),
                    ],
                    [`${item.count}`],
                  ),
                  h.button(
                    [
                      h.Type('button'),
                      h.AriaLabel(`More questions for ${topic.title}`),
                      h.OnClick(
                        Message.ChangedMixItemCount({
                          topicId: item.topicId,
                          delta: 1,
                        }),
                      ),
                      h.Class(
                        'flex size-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-ground hover:text-ink cursor-pointer',
                      ),
                    ],
                    [iconView('plus', h)],
                  ),
                ],
              ),
              h.button(
                [
                  h.Type('button'),
                  h.AriaLabel(`Remove ${topic.title}`),
                  h.OnClick(
                    Message.ClickedRemoveFromMix({ topicId: item.topicId }),
                  ),
                  h.Class(
                    'flex size-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-bad-soft hover:text-bad cursor-pointer',
                  ),
                ],
                [iconView('trash', h)],
              ),
            ],
          ),
        ],
      ),
  })

const mixBuilderPanelView = (model: Model, h: HtmlBuilder<Message>): Html => {
  if (model.mixBuilder === 'Closed' && model.mixDraft.length === 0) {
    return h.empty
  }
  const total = totalMixQuestions(model.mixDraft)
  const hasItems = model.mixDraft.length > 0

  return h.section(
    [
      h.AriaLabel('Mixed-topic sheet builder'),
      h.Class(
        'flex flex-col gap-4 rounded-2xl border border-accent/40 bg-surface p-5',
      ),
    ],
    [
      h.div(
        [
          h.Class(
            'flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3.5',
          ),
        ],
        [
          h.div(
            [h.Class('flex items-center gap-2.5')],
            [
              h.span([h.Class('text-accent')], [iconView('layers', h)]),
              h.div(
                [],
                [
                  h.h2(
                    [
                      h.Class(
                        'font-display text-lg font-semibold tracking-tight text-ink',
                      ),
                    ],
                    ['Custom mixed-topic worksheet'],
                  ),
                  h.p(
                    [h.Class('text-xs text-muted')],
                    [
                      'Open any math section and click “+ Mix” on exercises to combine them into one shareable sheet.',
                    ],
                  ),
                ],
              ),
            ],
          ),
          h.span(
            [h.Class('font-mono text-xs font-medium text-muted tabular-nums')],
            [`${total} / ${Catalog.MAX_QUESTIONS} questions`],
          ),
        ],
      ),
      hasItems
        ? h.ul(
            [h.Class('flex flex-col gap-2')],
            Array.map(model.mixDraft, item => mixBuilderRowView(item, h)),
          )
        : h.p(
            [
              h.Class(
                'rounded-xl border border-dashed border-edge bg-paper px-4 py-3.5 text-sm text-muted',
              ),
            ],
            [
              'No exercises selected yet. Open a section below and click “+ Mix” on any exercise card.',
            ],
          ),
      h.div(
        [h.Class('flex flex-wrap items-center justify-between gap-3 pt-1')],
        [
          h.div(
            [h.Class('flex items-center gap-3')],
            [
              hasItems
                ? h.button(
                    [
                      h.Type('button'),
                      h.OnClick(Message.ClickedClearMix()),
                      h.Class(
                        'text-xs font-medium text-muted hover:text-bad cursor-pointer',
                      ),
                    ],
                    ['Clear all'],
                  )
                : h.empty,
              h.button(
                [
                  h.Type('button'),
                  h.OnClick(Message.ClickedToggleMixBuilder()),
                  h.Class(
                    'text-xs font-medium text-muted hover:text-ink cursor-pointer',
                  ),
                ],
                ['Close builder'],
              ),
            ],
          ),
          hasItems
            ? h.a(
                [
                  h.Href(mixedSheetUrl(model.mixDraft)),
                  h.Class(
                    'inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-accent px-5 text-sm font-semibold text-on-accent transition-colors duration-150 hover:bg-accent-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                  ),
                ],
                [
                  iconView('layers', h),
                  `Build mixed worksheet (${total})`,
                ],
              )
            : h.empty,
        ],
      ),
    ],
  )
}

const libraryView = (model: Model, h: HtmlBuilder<Message>): Html => {
  const strands = allVisibleStrands(model)
  const isSearching = model.searchText.trim() !== ''
  const selectedStrand = Option.flatMap(model.maybeStrand, chosen =>
    Array.findFirst(strands, strand => strand.title === chosen),
  )

  return h.main(
    [
      h.Class(
        'mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8',
      ),
    ],
    [
      mixBuilderPanelView(model, h),
      isSearching
        ? h.div(
            [h.Class('flex flex-col gap-5')],
            [mainTabsView(model, strands, h), searchResultsView(model, h)],
          )
        : Option.match(selectedStrand, {
            onSome: strand =>
              h.div(
                [h.Class('flex flex-col gap-5')],
                [
                  mainTabsView(model, strands, h),
                  strandDetailView(model, strand, h),
                ],
              ),
            onNone: () =>
              h.div(
                [h.Class('flex flex-col gap-6')],
                [
                  h.div(
                    [
                      h.Class(
                        'flex flex-col gap-1.5 sm:flex-row sm:items-end sm:justify-between',
                      ),
                    ],
                    [
                      h.div(
                        [h.Class('flex flex-col gap-1')],
                        [
                          h.h1(
                            [
                              h.Class(
                                'font-display text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-[36px]',
                              ),
                            ],
                            ['Choose a branch of math'],
                          ),
                          h.p(
                            [h.Class('text-sm text-muted')],
                            [
                              'Select a section to explore its exercises, guides, and printable sheets.',
                            ],
                          ),
                        ],
                      ),
                      comingSoonSwitchView(model, h),
                    ],
                  ),
                  h.div(
                    [
                      h.Class(
                        'grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3',
                      ),
                    ],
                    Array.map(strands, strand =>
                      strandHubCardView(model, strand, h),
                    ),
                  ),
                ],
              ),
          }),
      Option.isSome(selectedStrand) || isSearching
        ? h.div(
            [
              h.Class(
                'flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4',
              ),
            ],
            [
              h.button(
                [
                  h.Type('button'),
                  h.OnClick(
                    Message.SelectedStrand({ maybeStrand: Option.none() }),
                  ),
                  h.Class(
                    'inline-flex items-center gap-1.5 text-xs font-medium text-muted transition-colors hover:text-accent cursor-pointer',
                  ),
                ],
                [iconView('chevronLeft', h), 'Back to all sections'],
              ),
              comingSoonSwitchView(model, h),
            ],
          )
        : h.empty,
    ],
  )
}

const notFoundView = (path: string, h: HtmlBuilder<Message>): Html =>
  h.main(
    [h.Class('mx-auto flex max-w-[1200px] flex-col gap-4 px-4 py-8 sm:px-8')],
    [
      h.h1([h.Class('font-display text-[34px] font-bold')], ['Page not found']),
      h.p([h.Class('text-muted')], [`Nothing lives at “${path}”.`]),
      h.a(
        [
          h.Href(libraryRouter()),
          h.Class('font-medium text-accent hover:underline'),
        ],
        ['Back to all topics'],
      ),
    ],
  )

const APP_NAME = 'Math Exercise Generator'

const routeTitle = (model: Model): string =>
  AppRoute.match<string>(model.route, {
    Library: () => APP_NAME,
    Worksheet: () =>
      Option.match(Worksheet.title(model.worksheetPage), {
        onNone: () => APP_NAME,
        onSome: topicTitle => `${topicTitle} | ${APP_NAME}`,
      }),
    MixedWorksheet: () =>
      Option.match(Worksheet.title(model.worksheetPage), {
        onNone: () => `Mixed Practice Worksheet | ${APP_NAME}`,
        onSome: sheetTitle => `${sheetTitle} | ${APP_NAME}`,
      }),
    NotFound: () => `Page not found | ${APP_NAME}`,
  })

export const view = (model: Model, h: HtmlBuilder<Message>): Document => {
  const routeContent = AppRoute.match(model.route, {
    Library: () => libraryView(model, h),
    Worksheet: () =>
      h.main(
        [],
        [
          h.submodel({
            slotId: 'worksheet',
            model: model.worksheetPage,
            view: Worksheet.view,
            toParentMessage: message =>
              Message.GotWorksheetMessage({ message }),
          }),
        ],
      ),
    MixedWorksheet: () =>
      h.main(
        [],
        [
          h.submodel({
            slotId: 'worksheet',
            model: model.worksheetPage,
            view: Worksheet.view,
            toParentMessage: message =>
              Message.GotWorksheetMessage({ message }),
          }),
        ],
      ),
    NotFound: ({ path }) => notFoundView(path, h),
  })

  return {
    title: routeTitle(model),
    body: h.div(
      [h.Class('min-h-screen bg-ground text-[15px] print:bg-white')],
      [headerView(model, h), routeContent],
    ),
  }
}
