import { Array, Effect, Match, Option, Schema } from 'effect'
import { Command, Runtime, Update } from 'foldkit'
import type { Document, Html, HtmlBuilder } from 'foldkit/html'
import { defineMessageUnion } from 'foldkit/message'
import { UrlRequest, load, pushUrl } from 'foldkit/navigation'
import { Transition } from 'foldkit/route'
import { modifyFields } from 'foldkit/struct'
import { Url, toString as urlToString } from 'foldkit/url'

import { Catalog, Difficulty, History, Strand } from './core'
import { Worksheet } from './page'
import {
  AppRoute,
  libraryRouter,
  mixedWorksheetRouter,
  urlToAppRoute,
} from './route'
import { mainMatView } from './view/main-mat'
import { iconView } from './view/math'

export { AppRoute } from './route'

// MODEL

/** Whether the library also lists the topics that have no levels yet. */
const ComingSoon = Schema.Literals(['Hidden', 'Shown'])
const MixBuilder = Schema.Literals(['Closed', 'Open'])
type MixBuilder = typeof MixBuilder.Type
const MatDrawer = Schema.Literals(['Closed', 'Open'])
type MatDrawer = typeof MatDrawer.Type
const ClearHistoryConfirm = Schema.Literals(['Idle', 'Confirming'])
type ClearHistoryConfirm = typeof ClearHistoryConfirm.Type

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
  matDrawer: MatDrawer.pipe(
    Schema.withConstructorDefault(Effect.succeed<MatDrawer>('Closed')),
  ),
  mixDraft: Schema.Array(Catalog.MixedItem).pipe(
    Schema.withConstructorDefault(
      Effect.succeed<ReadonlyArray<Catalog.MixedItem>>([]),
    ),
  ),
  statsDifficulty: Difficulty.StatsDifficulty.pipe(
    Schema.withConstructorDefault(
      Effect.succeed<Difficulty.StatsDifficulty>('Easy'),
    ),
  ),
  history: History.HistoryState.pipe(
    Schema.withConstructorDefault(
      Effect.succeed<History.HistoryState>(History.emptyHistory),
    ),
  ),
  todayKey: Schema.String.pipe(
    Schema.withConstructorDefault(Effect.succeed('')),
  ),
  clearHistoryConfirm: ClearHistoryConfirm.pipe(
    Schema.withConstructorDefault(
      Effect.succeed<ClearHistoryConfirm>('Idle'),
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
  SelectedStatsDifficulty: { difficulty: Difficulty.StatsDifficulty },
  ClickedToggleComingSoon: {},
  ClickedToggleMixBuilder: {},
  ClickedToggleMatDrawer: {},
  ClickedAddToMix: { topicId: Schema.String },
  SelectedMixItemLevel: { topicId: Schema.String, level: Schema.Number },
  ChangedMixItemCount: { topicId: Schema.String, delta: Schema.Number },
  ClickedRemoveFromMix: { topicId: Schema.String },
  ClickedClearMix: {},
  CompletedRecordSession: { record: History.SessionRecord },
  CompletedLoadHistory: {
    history: History.HistoryState,
    todayKey: Schema.String,
  },
  CompletedSaveHistory: {},
  CompletedClearHistory: {},
  ClickedClearHistory: {},
  ClickedConfirmClearHistory: {},
  ClickedCancelClearHistory: {},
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

  const folded = Update.foldChildInit(worksheetInit, {
    toParentModel: (worksheetPage): Model => ({
      route,
      searchText: '',
      maybeStrand: Option.none(),
      maybeSubStrand: Option.none(),
      comingSoon: 'Hidden',
      mixBuilder: 'Closed',
      matDrawer: 'Closed',
      mixDraft: [],
      statsDifficulty: 'Easy',
      history: History.emptyHistory,
      todayKey: '',
      clearHistoryConfirm: 'Idle',
      worksheetPage,
    }),
    toParentMessage: message => Message.GotWorksheetMessage({ message }),
  })
  return {
    model: folded.model,
    commands: [...(folded.commands ?? []), LoadHistory()],
  }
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

const LoadHistory = Command.define('LoadHistory', {
  messages: [Message.CompletedLoadHistory],
  execute: Effect.sync(() => {
    const history = History.loadHistoryFromStorage()
    const todayKey = History.localDateKey(Date.now())
    return Message.CompletedLoadHistory({ history, todayKey })
  }),
})

const RecordSession = Command.define('RecordSession', {
  args: {
    topicId: Schema.String,
    topicTitle: Schema.String,
    level: Schema.Number,
    seed: Schema.String,
    correct: Schema.Number,
    total: Schema.Number,
  },
  messages: [Message.CompletedRecordSession],
  execute: ({ topicId, topicTitle, level, seed, correct, total }) =>
    Effect.sync(() => {
      const completedAt = Date.now()
      const dateKey = History.localDateKey(completedAt)
      const record: History.SessionRecord = {
        id: `${topicId}-${level}-${seed}-${completedAt}`,
        topicId,
        topicTitle,
        level,
        seed,
        correct,
        total,
        completedAt,
        dateKey,
      }
      return Message.CompletedRecordSession({ record })
    }),
})

const SaveHistory = Command.define('SaveHistory', {
  args: { history: History.HistoryState },
  messages: [Message.CompletedSaveHistory],
  execute: ({ history }) =>
    Effect.sync(() => {
      History.saveHistoryToStorage(history)
      return Message.CompletedSaveHistory()
    }),
})

export const ClearHistory = Command.define('ClearHistory', {
  messages: [Message.CompletedClearHistory],
  execute: Effect.sync(() => {
    History.clearHistoryFromStorage()
    return Message.CompletedClearHistory()
  }),
})

// UPDATE

type UpdateReturn = Update.Return<Model, Message>
type Step = Update.Step<Model, Message>

const foldWorksheetEntry = <Input>(
  update: (
    worksheetPage: Worksheet.Model,
    input: Input,
  ) => Worksheet.UpdateReturnWithOut,
): Update.Fold<Model, Message, Input> =>
  Update.foldChild({
    update,
    read: (model: Model) => Option.some(model.worksheetPage),
    write: (model: Model, nextWorksheetPage) =>
      modifyFields(model, { worksheetPage: () => nextWorksheetPage }),
    toParentMessage: message => Message.GotWorksheetMessage({ message }),
    foldOutMessage: outMessage =>
      Worksheet.OutMessage.match<Step>(outMessage, {
        CheckedWorksheet: payload => model => ({
          model,
          commands: [RecordSession(payload)],
        }),
      }),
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
  model => ({
    model: modifyFields(model, {
      route: () => nextRoute,
      matDrawer: (): MatDrawer => 'Closed',
    }),
  })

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

    SelectedStatsDifficulty: ({ difficulty }) => ({
      model: modifyFields(model, {
        statsDifficulty: () => difficulty,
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

    ClickedToggleMatDrawer: () => ({
      model: modifyFields(model, {
        matDrawer: current => (current === 'Open' ? 'Closed' : 'Open'),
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
      const defaultLevel = Option.match(Catalog.findTopic(topicId), {
        onNone: () => 1,
        onSome: topic =>
          topic.strand === 'Statistics and probability'
            ? Difficulty.levelForDifficulty(topic, model.statsDifficulty)
            : 1,
      })
      return {
        model: modifyFields(model, {
          mixBuilder: (): MixBuilder => 'Open',
          mixDraft: items => [
            ...items,
            { topicId, level: defaultLevel, count: nextCount },
          ],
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

    CompletedRecordSession: ({ record }) => {
      const nextHistory = History.recordSession(model.history, record)
      return {
        model: modifyFields(model, {
          history: () => nextHistory,
          todayKey: () => record.dateKey,
        }),
        commands: [SaveHistory({ history: nextHistory })],
      }
    },

    CompletedLoadHistory: ({ history, todayKey }) => ({
      model: modifyFields(model, {
        history: () => history,
        todayKey: () => todayKey,
      }),
    }),

    CompletedSaveHistory: () => ({ model }),
    CompletedClearHistory: () => ({ model }),

    ClickedClearHistory: () => ({
      model: modifyFields(model, {
        clearHistoryConfirm: (): ClearHistoryConfirm => 'Confirming',
      }),
    }),

    ClickedConfirmClearHistory: () => ({
      model: modifyFields(model, {
        history: () => History.emptyHistory,
        clearHistoryConfirm: (): ClearHistoryConfirm => 'Idle',
      }),
      commands: [ClearHistory()],
    }),

    ClickedCancelClearHistory: () => ({
      model: modifyFields(model, {
        clearHistoryConfirm: (): ClearHistoryConfirm => 'Idle',
      }),
    }),

    GotWorksheetMessage: ({ message: worksheetMessage }) =>
      foldWorksheet(model, worksheetMessage),
  })

// VIEW

const shownItems = (
  model: Model,
  items: ReadonlyArray<Catalog.LibraryItem>,
): ReadonlyArray<Catalog.LibraryItem> =>
  model.comingSoon === 'Shown'
    ? items
    : Array.filter(items, item => item._tag === 'Ready')

const allVisibleStrands = (model: Model): ReadonlyArray<Catalog.Strand> =>
  Catalog.arrangeLibrary(shownItems(model, Catalog.library))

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
        h.Class('size-8 shrink-0 rounded-lg border border-line object-cover'),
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
        'order-3 flex h-10 w-full max-w-none items-center gap-2 rounded-xl border border-edge bg-ground px-3 text-muted transition-colors duration-150 focus-within:border-accent focus-within:bg-surface focus-within:ring-2 focus-within:ring-accent/15 sm:order-none sm:max-w-[360px]',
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
        'vt-header sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur-sm print:hidden',
      ),
    ],
    [
      h.div(
        [
          h.Class(
            'mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-3 gap-y-2.5 px-4 py-2.5 sm:flex-nowrap sm:gap-8 sm:px-8',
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
                  h.span(
                    [h.Class('hidden sm:inline')],
                    [mixCount > 0 ? `Mix (${mixCount})` : 'Build mixed sheet'],
                  ),
                  h.span(
                    [h.Class('sm:hidden')],
                    [mixCount > 0 ? `Mix (${mixCount})` : 'Mix'],
                  ),
                ],
              )
            : h.div(
                [h.Class('flex items-center gap-3 shrink-0')],
                [
                  h.button(
                    [
                      h.Type('button'),
                      h.AriaPressed(
                        model.matDrawer === 'Open' ? 'true' : 'false',
                      ),
                      h.OnClick(Message.ClickedToggleMatDrawer()),
                      h.Class(
                        `inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-3 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:text-sm ${model.matDrawer === 'Open' ? 'border-accent bg-accent-soft text-accent' : 'border-edge bg-surface text-ink hover:border-accent hover:text-accent'}`,
                      ),
                    ],
                    [iconView('grid', h), 'Math mat'],
                  ),
                  h.a(
                    [
                      h.Href(libraryRouter()),
                      h.Class(
                        'hidden min-h-9 shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-muted transition-colors duration-150 hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:inline-flex sm:text-sm',
                      ),
                    ],
                    [iconView('chevronLeft', h), 'All topics'],
                  ),
                ],
              ),
        ],
      ),
    ],
  )
}

const mixedSheetUrl = (items: ReadonlyArray<Catalog.MixedItem>): string =>
  mixedWorksheetRouter({
    items: Option.some(Catalog.encodeMixedItems(items)),
    seed: Option.none(),
  })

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
        'vt-mix-panel flex flex-col gap-4 rounded-2xl border border-accent/40 bg-surface p-5',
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
                      'Open any tile on the mat and click “+ Mix” on exercises to combine them into one shareable sheet.',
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
              'No exercises selected yet. Open a section tile below and click “+ Mix” on any exercise.',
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

const matPropsOf = (model: Model, mode: 'page' | 'drawer') => ({
  strands: allVisibleStrands(model),
  maybeStrand: model.maybeStrand,
  maybeSubStrand: model.maybeSubStrand,
  searchText: mode === 'page' ? model.searchText : '',
  comingSoonShown: model.comingSoon === 'Shown',
  statsDifficulty: model.statsDifficulty,
  mixTopicIds: Array.map(model.mixDraft, item => item.topicId),
  historySummary: History.summarizeHistory(model.history, model.todayKey),
  clearHistoryConfirming: model.clearHistoryConfirm === 'Confirming',
  mode,
  onSelectStrand: (maybeStrand: Option.Option<Strand>) =>
    Message.SelectedStrand({ maybeStrand }),
  onSelectSubStrand: (maybeSubStrand: Option.Option<string>) =>
    Message.SelectedSubStrand({ maybeSubStrand }),
  onSelectStatsDifficulty: (difficulty: Difficulty.StatsDifficulty) =>
    Message.SelectedStatsDifficulty({ difficulty }),
  onClearSearch: Message.UpdatedSearchText({ value: '' }),
  onToggleComingSoon: Message.ClickedToggleComingSoon(),
  onToggleMixTopic: (topicId: string) => Message.ClickedAddToMix({ topicId }),
  onClickClearHistory: Message.ClickedClearHistory(),
  onConfirmClearHistory: Message.ClickedConfirmClearHistory(),
  onCancelClearHistory: Message.ClickedCancelClearHistory(),
})

const matDrawerView = (model: Model, h: HtmlBuilder<Message>): Html => {
  if (model.route._tag === 'Library' || model.matDrawer !== 'Open') {
    return h.empty
  }

  return h.div(
    [
      h.Role('dialog'),
      h.AriaModal(true),
      h.AriaLabel('Math navigation mat drawer'),
      h.Class(
        'fixed inset-0 z-40 flex items-start justify-center overflow-y-auto p-4 pt-16 sm:p-8 sm:pt-20 print:hidden',
      ),
    ],
    [
      h.button([
        h.Type('button'),
        h.AriaLabel('Dismiss math mat'),
        h.OnClick(Message.ClickedToggleMatDrawer()),
        h.Class(
          'vt-mat-backdrop fixed inset-0 cursor-default bg-ink/45 backdrop-blur-[2px]',
        ),
      ]),
      h.div(
        [h.Class('vt-mat-drawer relative z-10 w-full max-w-[1120px] shadow-xl')],
        [
          mainMatView(
            {
              ...matPropsOf(model, 'drawer'),
              onCloseDrawer: Message.ClickedToggleMatDrawer(),
            },
            h,
          ),
        ],
      ),
    ],
  )
}

const libraryView = (model: Model, h: HtmlBuilder<Message>): Html =>
  h.main(
    [
      h.Class(
        'mx-auto flex max-w-[1200px] flex-col gap-5 px-4 py-5 sm:px-8 sm:py-7',
      ),
    ],
    [
      mixBuilderPanelView(model, h),
      mainMatView(matPropsOf(model, 'page'), h),
    ],
  )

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
      [headerView(model, h), routeContent, matDrawerView(model, h)],
    ),
  }
}
