import { Array, Effect, Match, Option, Schema, pipe } from 'effect'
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

export { AppRoute } from './route'

// MODEL

/** Whether the library also lists the topics that have no levels yet. */
const ComingSoon = Schema.Literals(['Hidden', 'Shown'])

export const Model = Schema.Struct({
  route: AppRoute,
  searchText: Schema.String,
  maybeStrand: Schema.Option(Strand),
  comingSoon: ComingSoon,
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
  ClickedToggleComingSoon: {},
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
    Match.orElse((): Worksheet.UpdateReturn => ({
      model: Worksheet.initialModel,
    })),
  )

  return Update.foldChildInit(worksheetInit, {
    toParentModel: worksheetPage => ({
      route,
      searchText: '',
      maybeStrand: Option.none(),
      comingSoon: 'Hidden',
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

const setRoute =
  (nextRoute: AppRoute): Step =>
  model => ({ model: modifyFields(model, { route: () => nextRoute }) })

const keepModel: Step = model => ({ model })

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

      return Update.combine(model, [setRoute(nextRoute), informWorksheetRoute])
    },

    UpdatedSearchText: ({ value }) => ({
      model: modifyFields(model, { searchText: () => value }),
    }),

    SelectedStrand: ({ maybeStrand }) => ({
      model: modifyFields(model, { maybeStrand: () => maybeStrand }),
    }),

    ClickedToggleComingSoon: () => ({
      model: modifyFields(model, {
        comingSoon: comingSoon => (comingSoon === 'Shown' ? 'Hidden' : 'Shown'),
      }),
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
        'flex min-h-11 shrink-0 items-center gap-3 whitespace-nowrap rounded-lg text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
      ),
    ],
    [
      h.span(
        [
          h.AriaHidden(true),
          h.Class(
            'flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent font-display text-xl font-semibold text-on-accent',
          ),
        ],
        ['÷'],
      ),
      h.span(
        [h.Class('font-display text-xl font-semibold tracking-tight')],
        ['Math Exercise Generator'],
      ),
    ],
  )

const searchView = (searchText: string, h: HtmlBuilder<Message>): Html =>
  h.search(
    [
      h.Class(
        'ml-auto flex h-11 max-w-[420px] flex-[1_1_240px] items-center gap-2.5 rounded-xl border border-edge bg-ground px-3.5 text-muted transition-colors duration-150 focus-within:border-accent focus-within:bg-surface focus-within:ring-2 focus-within:ring-accent/15',
      ),
    ],
    [
      iconView('search', h),
      h.label([h.For('topic-search'), h.Class('sr-only')], ['Search topics']),
      h.input([
        h.Id('topic-search'),
        h.Type('search'),
        h.Value(searchText),
        h.Placeholder('Search topics, e.g. mixed numbers'),
        h.Autocomplete('off'),
        h.OnInput(value => Message.UpdatedSearchText({ value })),
        h.Class(
          'min-w-0 flex-1 bg-transparent text-[15px] text-ink placeholder:text-muted/75 outline-none',
        ),
      ]),
      searchText.trim() !== ''
        ? h.button(
            [
              h.Type('button'),
              h.AriaLabel('Clear search'),
              h.OnClick(Message.UpdatedSearchText({ value: '' })),
              h.Class(
                'flex size-7 shrink-0 items-center justify-center rounded-md text-muted transition-colors duration-150 hover:bg-line/60 hover:text-ink cursor-pointer focus-visible:outline-2 focus-visible:outline-accent',
              ),
            ],
            [iconView('cross', h)],
          )
        : h.empty,
    ],
  )

const headerView = (model: Model, h: HtmlBuilder<Message>): Html =>
  h.header(
    [
      h.Class(
        'sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur-sm print:hidden',
      ),
    ],
    [
      h.div(
        [
          h.Class(
            'mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-x-8 gap-y-3 px-4 py-3 sm:px-8',
          ),
        ],
        [
          logoView(h),
          model.route._tag === 'Library'
            ? searchView(model.searchText, h)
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

const levelUrl = (topic: Topic, level: number): string =>
  worksheetRouter({
    topicId: topic.id,
    level,
    count: Option.none(),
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
        'graph-paper flex h-[116px] items-center justify-center border-b border-line px-4',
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
          'graph-paper flex h-[116px] items-center border-b border-line px-4',
        ),
      ],
      [
        h.p(
          [h.Class('line-clamp-3 text-[14px] leading-relaxed text-ink')],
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
        'graph-paper flex h-[116px] items-center justify-center gap-2.5 border-b border-line font-math text-[28px] font-medium text-ink tabular-nums',
      ),
    ],
    [
      ...tokensView(topic.sample, h),
      isSingleValue ? h.span([h.Class('font-math text-muted')], ['=']) : h.empty,
      isSingleValue
        ? h.span([
            h.Class(
              'inline-block h-8 w-9 rounded-md border-2 border-accent bg-surface',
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
        'graph-paper flex h-[116px] items-center justify-center border-b border-line px-5',
      ),
    ],
    tokensView(diagrams, h),
  )

/** A topic's sample on its library card: a table or diagram on its own, or
 *  else the sample's words and tokens. */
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

const topicCardView = (topic: Topic, h: HtmlBuilder<Message>): Html =>
  h.keyed('li')(
    topic.id,
    [h.Class('flex')],
    [
      h.article(
        [
          h.Class(
            'group flex flex-1 flex-col overflow-hidden rounded-xl border border-line bg-surface transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 hover:border-accent/70 hover:shadow-sm',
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
                [h.Class('flex flex-1 flex-col gap-1 px-4 pt-3.5 pb-3')],
                [
                  h.span(
                    [
                      h.Class(
                        'font-display text-[17px] leading-snug font-semibold text-ink transition-colors duration-150 group-hover:text-accent',
                      ),
                    ],
                    [topic.title],
                  ),
                  h.span(
                    [h.Class('text-xs text-muted tabular-nums')],
                    [
                      `${topic.levels.length} ${topic.levels.length === 1 ? 'level' : 'levels'}`,
                    ],
                  ),
                ],
              ),
            ],
          ),
          h.div(
            [
              h.Class(
                'flex items-center justify-between gap-2 border-t border-line/70 bg-paper/60 px-4 py-2',
              ),
            ],
            [
              h.span([h.Class('text-[11px] font-medium text-muted')], ['Jump to level']),
              h.div(
                [h.Class('flex items-center gap-1')],
                Array.makeBy(topic.levels.length, index => index + 1).map(
                  level =>
                    h.keyed('a')(
                      `level-${level}`,
                      [
                        h.Href(levelUrl(topic, level)),
                        h.AriaLabel(`${topic.title}, level ${level}`),
                        h.Class(
                          'flex size-7 items-center justify-center rounded-md text-xs font-semibold text-muted tabular-nums transition-colors duration-150 hover:bg-accent hover:text-on-accent focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent',
                        ),
                      ],
                      [`${level}`],
                    ),
                ),
              ),
            ],
          ),
        ],
      ),
    ],
  )

/** A topic that is in the topic tree but has no levels yet. It is not a link:
 *  there is no worksheet to open, so it only says what is coming. */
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
            'flex flex-1 cursor-not-allowed flex-col gap-2 rounded-xl border border-dashed border-edge bg-surface/50 p-4 text-muted',
          ),
        ],
        [
          h.span(
            [
              h.Class(
                'font-display text-[16px] leading-snug font-semibold text-ink/75',
              ),
            ],
            [topic.title],
          ),
          h.span(
            [h.Class('line-clamp-2 text-[13px] leading-relaxed')],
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
  item: Catalog.LibraryItem,
  h: HtmlBuilder<Message>,
): Html =>
  item._tag === 'Ready'
    ? topicCardView(item.topic, h)
    : comingSoonCardView(item.topic, h)

const subStrandView = (
  strand: Catalog.Strand,
  subStrand: Catalog.SubStrand,
  h: HtmlBuilder<Message>,
): Html =>
  h.keyed('div')(
    `${strand.title}/${subStrand.title}`,
    [h.Class('flex flex-col gap-3.5')],
    [
      h.h3(
        [h.Class('text-sm font-semibold text-muted')],
        [subStrand.title],
      ),
      h.ul(
        [h.Class('grid grid-cols-[repeat(auto-fill,minmax(248px,1fr))] gap-4')],
        Array.map(subStrand.items, item => libraryItemView(item, h)),
      ),
    ],
  )

const topicCount = (count: number): string =>
  `${count} ${count === 1 ? 'topic' : 'topics'}`

const strandView = (
  model: Model,
  strand: Catalog.Strand,
  h: HtmlBuilder<Message>,
): Html =>
  h.keyed('section')(
    strand.title,
    [h.Class('flex flex-col gap-6')],
    [
      h.div(
        [
          h.Class(
            'flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-line pb-3',
          ),
        ],
        [
          h.h2(
            [h.Class('font-display text-2xl font-semibold tracking-tight')],
            [strand.title],
          ),
          h.span(
            [h.Class('text-sm text-muted tabular-nums')],
            [
              model.comingSoon === 'Shown'
                ? `${strand.readyCount} ready · ${strand.comingSoonCount} coming soon`
                : topicCount(strand.readyCount),
            ],
          ),
        ],
      ),
      ...Array.map(strand.subStrands, subStrand =>
        subStrandView(strand, subStrand, h),
      ),
    ],
  )

const strandFilterView = (
  label: string,
  count: number,
  maybeStrand: Option.Option<Strand>,
  isSelected: boolean,
  h: HtmlBuilder<Message>,
): Html =>
  h.keyed('button')(
    Option.getOrElse(maybeStrand, () => 'all-topics'),
    [
      h.Type('button'),
      h.AriaPressed(isSelected ? 'true' : 'false'),
      h.OnClick(Message.SelectedStrand({ maybeStrand })),
      h.Class(
        `flex min-h-10 items-center justify-between gap-3 whitespace-nowrap rounded-xl px-3.5 text-left text-sm transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${isSelected ? 'bg-accent font-semibold text-on-accent' : 'font-medium text-ink hover:bg-surface'}`,
      ),
    ],
    [
      h.span([h.Class('truncate')], [label]),
      h.span(
        [
          h.Class(
            `shrink-0 font-mono text-xs tabular-nums ${isSelected ? 'text-on-accent/85' : 'text-muted'}`,
          ),
        ],
        [`${count}`],
      ),
    ],
  )

/** The library's topics: every one, or only those ready to use while coming
 *  soon is hidden. */
const shownItems = (
  model: Model,
  items: ReadonlyArray<Catalog.LibraryItem>,
): ReadonlyArray<Catalog.LibraryItem> =>
  model.comingSoon === 'Shown'
    ? items
    : Array.filter(items, item => item._tag === 'Ready')

const categoriesView = (model: Model, h: HtmlBuilder<Message>): Html =>
  h.nav(
    [
      h.AriaLabel('Categories'),
      h.Class(
        'flex w-full flex-row flex-wrap gap-1.5 lg:sticky lg:top-22 lg:w-60 lg:shrink-0 lg:flex-col lg:gap-1',
      ),
    ],
    [
      h.p(
        [
          h.Class(
            'hidden px-3.5 pb-1.5 text-xs font-semibold text-muted lg:block',
          ),
        ],
        ['Curriculum strands'],
      ),
      strandFilterView(
        'All topics',
        shownItems(model, Catalog.library).length,
        Option.none(),
        Option.isNone(model.maybeStrand),
        h,
      ),
      ...pipe(
        Catalog.arrangeLibrary(shownItems(model, Catalog.library)),
        Array.map(strand =>
          strandFilterView(
            strand.title,
            strand.readyCount + strand.comingSoonCount,
            Option.some(strand.title),
            Option.contains(model.maybeStrand, strand.title),
            h,
          ),
        ),
      ),
    ],
  )

const visibleStrands = (model: Model): ReadonlyArray<Catalog.Strand> =>
  pipe(
    shownItems(model, Catalog.searchLibrary(model.searchText)),
    Array.filter(({ topic }) =>
      Option.match(model.maybeStrand, {
        onNone: () => true,
        onSome: strand => topic.strand === strand,
      }),
    ),
    Catalog.arrangeLibrary,
  )

const emptyLibraryText = (model: Model): string => {
  const searchText = model.searchText.trim()
  if (searchText !== '') {
    return `No topics match “${searchText}”.`
  }
  return 'No topics here are ready yet. Show coming soon to see what is planned.'
}

/** A switch that adds the topics with no levels yet to the library. */
const comingSoonSwitchView = (model: Model, h: HtmlBuilder<Message>): Html => {
  const isShown = model.comingSoon === 'Shown'
  return h.button(
    [
      h.Type('button'),
      h.Role('switch'),
      h.AriaChecked(isShown),
      h.OnClick(Message.ClickedToggleComingSoon()),
      h.Class(
        'inline-flex min-h-11 w-fit shrink-0 cursor-pointer items-center gap-3 whitespace-nowrap rounded-xl text-sm font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
      ),
    ],
    [
      h.span(
        [
          h.AriaHidden(true),
          h.Class(
            `relative inline-flex h-6 w-11 shrink-0 rounded-full border-[1.5px] transition-colors duration-150 ${isShown ? 'border-accent bg-accent' : 'border-edge bg-surface'}`,
          ),
        ],
        [
          h.span([
            h.Class(
              `absolute top-[2px] size-[17px] rounded-full transition-transform duration-150 ${isShown ? 'translate-x-[21px] bg-on-accent' : 'translate-x-[2px] bg-field'}`,
            ),
          ]),
        ],
      ),
      'Show coming soon',
    ],
  )
}

const catalogStats = (): Readonly<{ topics: number; levels: number }> =>
  Array.reduce(Catalog.library, { topics: 0, levels: 0 }, (acc, item) =>
    item._tag === 'Ready'
      ? {
          topics: acc.topics + 1,
          levels: acc.levels + item.topic.levels.length,
        }
      : acc,
  )

const libraryView = (model: Model, h: HtmlBuilder<Message>): Html => {
  const stats = catalogStats()

  return h.div(
    [
      h.Class(
        'mx-auto flex max-w-[1320px] flex-col gap-8 px-4 py-7 sm:px-8 sm:py-10 lg:flex-row lg:items-start lg:gap-10',
      ),
    ],
    [
      categoriesView(model, h),
      h.main(
        [h.Class('flex min-w-0 flex-1 flex-col gap-10')],
        [
          h.section(
            [
              h.Class(
                'flex flex-col gap-5 border-b border-line pb-7 sm:flex-row sm:items-end sm:justify-between',
              ),
            ],
            [
              h.div(
                [h.Class('flex max-w-[640px] flex-col gap-2.5')],
                [
                  h.h1(
                    [
                      h.Class(
                        'font-display text-[36px] leading-[1.12] font-semibold tracking-tight text-balance sm:text-[42px]',
                      ),
                    ],
                    ['Pick what to practise'],
                  ),
                  h.p(
                    [h.Class('text-base leading-relaxed text-muted')],
                    [
                      'Every topic has levels from first steps to stretch. Choose a card to print a worksheet, practise in focus mode, export LaTeX, or answer on screen and check your work.',
                    ],
                  ),
                  h.p(
                    [
                      h.Class(
                        'flex flex-wrap items-center gap-2 pt-1 text-xs font-medium text-muted tabular-nums',
                      ),
                    ],
                    [
                      `${stats.topics} topics ready`,
                      h.span([h.AriaHidden(true)], ['·']),
                      `${stats.levels} graded levels`,
                      h.span([h.AriaHidden(true)], ['·']),
                      'Seeded shareable links',
                    ],
                  ),
                ],
              ),
              comingSoonSwitchView(model, h),
            ],
          ),
          ...Array.match(visibleStrands(model), {
            onEmpty: () => [
              h.div(
                [
                  h.Class(
                    'flex flex-col items-start gap-3 rounded-xl border border-line bg-surface px-6 py-7',
                  ),
                  h.AriaLive('polite'),
                ],
                [
                  h.p([h.Class('text-base text-muted')], [emptyLibraryText(model)]),
                  model.searchText.trim() !== ''
                    ? h.button(
                        [
                          h.Type('button'),
                          h.OnClick(Message.UpdatedSearchText({ value: '' })),
                          h.Class(
                            'text-sm font-semibold text-accent hover:underline cursor-pointer',
                          ),
                        ],
                        ['Reset search'],
                      )
                    : h.empty,
                ],
              ),
            ],
            onNonEmpty: strands =>
              Array.map(strands, strand => strandView(model, strand, h)),
          }),
        ],
      ),
    ],
  )
}

const notFoundView = (path: string, h: HtmlBuilder<Message>): Html =>
  h.main(
    [h.Class('mx-auto flex max-w-[1280px] flex-col gap-4 px-4 py-8 sm:px-8')],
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
