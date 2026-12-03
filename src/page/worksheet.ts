import { Array, Effect, Option, Random, Schema, String, pipe } from 'effect'
import { Command, Dom, Submodel, type Update } from 'foldkit'
import type { Html, HtmlBuilder } from 'foldkit/html'
import { defineMessageUnion } from 'foldkit/message'
import { pushUrl, replaceUrl } from 'foldkit/navigation'
import { defineTaggedUnion } from 'foldkit/schema'
import { modifyFields } from 'foldkit/struct'

import { Catalog, Check, Entry, Latex, Problem, type Topic } from '../core'
import {
  AppRoute,
  type WorksheetRoute,
  libraryRouter,
  worksheetRouter,
} from '../route'
import {
  blankView,
  iconView,
  proseView,
  stackedView,
  tableView,
  tokenView,
  tokensView,
} from '../view/math'

// MODEL

const Marking = Schema.Literals(['Unmarked', 'Marked'])
type Marking = typeof Marking.Type

const AnswerKey = Schema.Literals(['Hidden', 'Shown'])
const PrintedKey = Schema.Literals(['Included', 'Excluded'])

const PrintColumns = Schema.Literals(['One', 'Two'])
type PrintColumns = typeof PrintColumns.Type

const PrintSpacing = Schema.Literals(['Compact', 'Standard', 'Roomy'])
type PrintSpacing = typeof PrintSpacing.Type

const StudentHeader = Schema.Literals(['Shown', 'Hidden'])
type StudentHeader = typeof StudentHeader.Type

const ViewMode = Schema.Literals([
  'Interactive',
  'Focus',
  'PrintPreview',
  'Latex',
])
type ViewMode = typeof ViewMode.Type

const LatexFormat = Schema.Literals(['Document', 'Snippets'])
type LatexFormat = typeof LatexFormat.Type

const LatexAnswers = Schema.Literals(['Excluded', 'Included'])
type LatexAnswers = typeof LatexAnswers.Type

const InlineLatex = Schema.Literals(['Hidden', 'Shown'])
type InlineLatex = typeof InlineLatex.Type

const LinkCopy = Schema.Literals(['Idle', 'Copied', 'Failed'])
type LinkCopy = typeof LinkCopy.Type

export const Sheet = defineTaggedUnion({
  Idle: {},
  UnknownTopic: { topicId: Schema.String },
  AwaitingSeed: {
    topicId: Schema.String,
    level: Schema.Number,
    count: Schema.Number,
  },
  Generating: { spec: Catalog.WorksheetSpec },
  Ready: {
    spec: Catalog.WorksheetSpec,
    problems: Schema.Array(Problem.Problem),
    responses: Schema.Array(Schema.Array(Schema.String)),
    marking: Marking,
  },
})
export type Sheet = typeof Sheet.Type
type ReadySheet = typeof Sheet.Ready.Type

export const Model = Schema.Struct({
  sheet: Sheet,
  answerKey: AnswerKey,
  printedKey: PrintedKey,
  printColumns: PrintColumns.pipe(
    Schema.withConstructorDefault(Effect.succeed<PrintColumns>('Two')),
  ),
  printSpacing: PrintSpacing.pipe(
    Schema.withConstructorDefault(Effect.succeed<PrintSpacing>('Standard')),
  ),
  studentHeader: StudentHeader.pipe(
    Schema.withConstructorDefault(Effect.succeed<StudentHeader>('Shown')),
  ),
  viewMode: ViewMode.pipe(
    Schema.withConstructorDefault(Effect.succeed<ViewMode>('Interactive')),
  ),
  focusQuestion: Schema.Number.pipe(
    Schema.withConstructorDefault(Effect.succeed(0)),
  ),
  linkCopy: LinkCopy.pipe(
    Schema.withConstructorDefault(Effect.succeed<LinkCopy>('Idle')),
  ),
  latexFormat: LatexFormat.pipe(
    Schema.withConstructorDefault(Effect.succeed<LatexFormat>('Document')),
  ),
  latexAnswers: LatexAnswers.pipe(
    Schema.withConstructorDefault(Effect.succeed<LatexAnswers>('Excluded')),
  ),
  inlineLatex: InlineLatex.pipe(
    Schema.withConstructorDefault(Effect.succeed<InlineLatex>('Hidden')),
  ),
  latexCopy: LinkCopy.pipe(
    Schema.withConstructorDefault(Effect.succeed<LinkCopy>('Idle')),
  ),
})
export type Model = typeof Model.Type

export const initialModel: Model = {
  sheet: Sheet.Idle(),
  answerKey: 'Hidden',
  printedKey: 'Included',
  printColumns: 'Two',
  printSpacing: 'Standard',
  studentHeader: 'Shown',
  viewMode: 'Interactive',
  focusQuestion: 0,
  linkCopy: 'Idle',
  latexFormat: 'Document',
  latexAnswers: 'Excluded',
  inlineLatex: 'Hidden',
  latexCopy: 'Idle',
}

// MESSAGE

export const Message = defineMessageUnion({
  ChangedRoute: { route: AppRoute.Worksheet },
  CompletedGenerateSeed: { seed: Schema.String },
  CompletedReplaceWorksheetUrl: {},
  CompletedPushWorksheetUrl: {},
  CompletedGenerateWorksheet: {
    spec: Catalog.WorksheetSpec,
    problems: Schema.Array(Problem.Problem),
  },
  UpdatedAnswer: {
    question: Schema.Number,
    part: Schema.Number,
    value: Schema.String,
  },
  SelectedChoice: {
    question: Schema.Number,
    part: Schema.Number,
    value: Schema.String,
  },
  PressedEnterInAnswer: { question: Schema.Number, part: Schema.Number },
  CompletedFocusAnswer: {},
  ClickedCheckAnswers: {},
  ClickedClearAnswers: {},
  ClickedRetryMissed: {},
  ClickedToggleAnswerKey: {},
  ClickedTogglePrintedKey: {},
  SelectedPrintColumns: { columns: PrintColumns },
  SelectedPrintSpacing: { spacing: PrintSpacing },
  ClickedToggleStudentHeader: {},
  ClickedTogglePrintPreview: {},
  SelectedViewMode: { mode: ViewMode },
  SelectedFocusQuestion: { question: Schema.Number },
  ClickedNewQuestions: {},
  ClickedCopyLink: {},
  SucceededCopyWorksheetLink: {},
  FailedCopyWorksheetLink: {},
  CompletedWaitAfterCopy: {},
  SelectedLatexFormat: { format: LatexFormat },
  ClickedToggleLatexAnswers: {},
  ClickedToggleInlineLatex: {},
  ClickedCopyLatex: { source: Schema.String },
  SucceededCopyLatex: {},
  FailedCopyLatex: {},
  CompletedWaitAfterLatexCopy: {},
  ClickedPrint: {},
  CompletedPrintPage: {},
})
export type Message = typeof Message.Type

// COMMAND

const SEED_SPACE = 36 ** 6

export const GenerateSeed = Command.define('GenerateSeed', {
  messages: [Message.CompletedGenerateSeed],
  execute: Random.nextIntBetween(0, SEED_SPACE).pipe(
    Effect.map(value =>
      Message.CompletedGenerateSeed({
        seed: value.toString(36).padStart(6, '0'),
      }),
    ),
  ),
})

export const GenerateWorksheet = Command.define('GenerateWorksheet', {
  args: { spec: Catalog.WorksheetSpec },
  messages: [Message.CompletedGenerateWorksheet],
  execute: ({ spec }) =>
    Catalog.generateWorksheet(spec).pipe(
      Effect.map(problems =>
        Message.CompletedGenerateWorksheet({ spec, problems }),
      ),
    ),
})

export const ReplaceWorksheetUrl = Command.define('ReplaceWorksheetUrl', {
  args: { url: Schema.String },
  messages: [Message.CompletedReplaceWorksheetUrl],
  execute: ({ url }) =>
    replaceUrl(url).pipe(Effect.as(Message.CompletedReplaceWorksheetUrl())),
})

export const PushWorksheetUrl = Command.define('PushWorksheetUrl', {
  args: { url: Schema.String },
  messages: [Message.CompletedPushWorksheetUrl],
  execute: ({ url }) =>
    pushUrl(url).pipe(Effect.as(Message.CompletedPushWorksheetUrl())),
})

export const FocusAnswer = Command.define('FocusAnswer', {
  args: { selector: Schema.String },
  messages: [Message.CompletedFocusAnswer],
  execute: ({ selector }) =>
    Dom.focus(selector).pipe(
      Effect.as(Message.CompletedFocusAnswer()),
      Effect.catch(() => Effect.succeed(Message.CompletedFocusAnswer())),
    ),
})

export const CopyWorksheetLink = Command.define('CopyWorksheetLink', {
  messages: [
    Message.SucceededCopyWorksheetLink,
    Message.FailedCopyWorksheetLink,
  ],
  execute: Effect.tryPromise(() =>
    navigator.clipboard.writeText(window.location.href),
  ).pipe(
    Effect.as(Message.SucceededCopyWorksheetLink()),
    Effect.catch(() => Effect.succeed(Message.FailedCopyWorksheetLink())),
  ),
})

export const WaitAfterCopy = Command.define('WaitAfterCopy', {
  messages: [Message.CompletedWaitAfterCopy],
  execute: Effect.sleep('2 seconds').pipe(
    Effect.as(Message.CompletedWaitAfterCopy()),
  ),
})

export const CopyLatex = Command.define('CopyLatex', {
  args: { source: Schema.String },
  messages: [Message.SucceededCopyLatex, Message.FailedCopyLatex],
  execute: ({ source }) =>
    Effect.tryPromise(() => navigator.clipboard.writeText(source)).pipe(
      Effect.as(Message.SucceededCopyLatex()),
      Effect.catch(() => Effect.succeed(Message.FailedCopyLatex())),
    ),
})

export const WaitAfterLatexCopy = Command.define('WaitAfterLatexCopy', {
  messages: [Message.CompletedWaitAfterLatexCopy],
  execute: Effect.sleep('2 seconds').pipe(
    Effect.as(Message.CompletedWaitAfterLatexCopy()),
  ),
})

export const PrintPage = Command.define('PrintPage', {
  messages: [Message.CompletedPrintPage],
  execute: Effect.sync(() => window.print()).pipe(
    Effect.as(Message.CompletedPrintPage()),
  ),
})

// UPDATE

export type UpdateReturn = Update.Return<Model, Message>

const specUrl = (spec: Catalog.WorksheetSpec): string =>
  worksheetRouter({
    topicId: spec.topicId,
    level: spec.level,
    count: Option.some(spec.count),
    seed: Option.some(spec.seed),
  })

const setSheet = (model: Model, sheet: Sheet): Model =>
  modifyFields(model, { sheet: () => sheet })

const isShowing = (sheet: Sheet, spec: Catalog.WorksheetSpec): boolean =>
  Sheet.match<boolean>(sheet, {
    Idle: () => false,
    UnknownTopic: () => false,
    AwaitingSeed: () => false,
    Generating: generating => specUrl(generating.spec) === specUrl(spec),
    Ready: ready => specUrl(ready.spec) === specUrl(spec),
  })

const enter = (model: Model, route: WorksheetRoute): UpdateReturn =>
  Option.match(Catalog.findTopic(route.topicId), {
    onNone: () => ({
      model: setSheet(model, Sheet.UnknownTopic({ topicId: route.topicId })),
    }),
    onSome: topic => {
      const level = Catalog.clampLevel(topic, route.level)
      const count = Catalog.clampCount(
        Option.getOrElse(route.count, () => Catalog.DEFAULT_QUESTIONS),
      )
      const maybeSeed = pipe(
        route.seed,
        Option.map(Catalog.sanitizeSeed),
        Option.filter(String.isNonEmpty),
      )

      return Option.match(maybeSeed, {
        onNone: (): UpdateReturn => ({
          model: setSheet(
            model,
            Sheet.AwaitingSeed({ topicId: topic.id, level, count }),
          ),
          commands: [GenerateSeed()],
        }),
        onSome: (seed): UpdateReturn => {
          const spec = { topicId: topic.id, level, count, seed }
          if (isShowing(model.sheet, spec)) {
            return { model }
          }
          return {
            model: setSheet(model, Sheet.Generating({ spec })),
            commands: [GenerateWorksheet({ spec })],
          }
        },
      })
    },
  })

export const init = (route: WorksheetRoute): UpdateReturn =>
  enter(initialModel, route)

const modifyReady = (
  model: Model,
  modify: (ready: ReadySheet) => ReadySheet,
): Model =>
  Sheet.match<Model>(model.sheet, {
    Idle: () => model,
    UnknownTopic: () => model,
    AwaitingSeed: () => model,
    Generating: () => model,
    Ready: ready => setSheet(model, modify(ready)),
  })

const modifyAt = <A>(
  items: ReadonlyArray<A>,
  position: number,
  modify: (item: A) => A,
): ReadonlyArray<A> =>
  Array.map(items, (item, index) => (index === position ? modify(item) : item))

const setPart = (
  ready: ReadySheet,
  question: number,
  part: number,
  value: string,
): ReadySheet =>
  modifyFields(ready, {
    marking: (): Marking => 'Unmarked',
    responses: responses =>
      modifyAt(responses, question, parts =>
        modifyAt(parts, part, () => value),
      ),
  })

const maskedValue = (
  ready: ReadySheet,
  question: number,
  part: number,
  value: string,
): string =>
  pipe(
    Array.get(ready.problems, question),
    Option.flatMap(problem => Array.get(Entry.fields(problem), part)),
    Option.match({
      onNone: () => value,
      onSome: field => Entry.mask(field, value),
    }),
  )

const answerBoxId = (question: number, part: number): string =>
  `answer-${question}-${part}`

const isTextField = (field: Entry.Field): boolean =>
  Entry.box(field)._tag === 'Text'

const firstTextBoxIn = (
  ready: ReadySheet,
  question: number,
): Option.Option<string> =>
  pipe(
    Array.get(ready.problems, question),
    Option.flatMap(problem =>
      pipe(
        Entry.fields(problem),
        Array.findFirstIndex(isTextField),
        Option.map(index => answerBoxId(question, index)),
      ),
    ),
  )

const nextTextBoxInSameQuestion = (
  ready: ReadySheet,
  question: number,
  part: number,
): Option.Option<string> =>
  pipe(
    Array.get(ready.problems, question),
    Option.flatMap(problem =>
      pipe(
        Entry.fields(problem),
        Array.findFirstIndex(
          (field, index) => index > part && isTextField(field),
        ),
        Option.map(index => answerBoxId(question, index)),
      ),
    ),
  )

/** The box Enter should move to: the next text box of the same question, or
 *  the first text box of the next question that has one at all. Choices, such
 *  as the minus toggle in front of a signed fraction, are skipped. */
const nextAnswerBox = (
  ready: ReadySheet,
  question: number,
  part: number,
): Option.Option<string> =>
  pipe(
    ready.problems,
    Array.drop(question),
    Array.findFirst((problem, offset) => {
      const from = offset === 0 ? part + 1 : 0
      return pipe(
        Entry.fields(problem),
        Array.findFirstIndex(
          (field, index) => index >= from && isTextField(field),
        ),
        Option.map(index => answerBoxId(question + offset, index)),
      )
    }),
  )

const clampFocusIndex = (ready: ReadySheet, index: number): number => {
  if (ready.problems.length === 0) {
    return 0
  }
  return Math.max(0, Math.min(ready.problems.length - 1, index))
}

const seedTarget = (
  sheet: Sheet,
): Option.Option<
  Readonly<{ topicId: string; level: number; count: number; isFirst: boolean }>
> =>
  Sheet.match(sheet, {
    Idle: () => Option.none(),
    UnknownTopic: () => Option.none(),
    AwaitingSeed: ({ topicId, level, count }) =>
      Option.some({ topicId, level, count, isFirst: true }),
    Generating: ({ spec }) =>
      Option.some({
        topicId: spec.topicId,
        level: spec.level,
        count: spec.count,
        isFirst: false,
      }),
    Ready: ({ spec }) =>
      Option.some({
        topicId: spec.topicId,
        level: spec.level,
        count: spec.count,
        isFirst: false,
      }),
  })

const verdictOf = (ready: ReadySheet, question: number): Check.Verdict =>
  pipe(
    Option.all({
      problem: Array.get(ready.problems, question),
      parts: Array.get(ready.responses, question),
    }),
    Option.match({
      onNone: () => Check.Verdict.Empty(),
      onSome: ({ problem, parts }) =>
        Check.check(problem.answer, Entry.compose(problem, parts)),
    }),
  )

export const update = (model: Model, message: Message) =>
  Message.match<UpdateReturn>(message, {
    ChangedRoute: ({ route }) => enter(model, route),

    CompletedGenerateSeed: ({ seed }) =>
      Option.match(seedTarget(model.sheet), {
        onNone: (): UpdateReturn => ({ model }),
        onSome: ({ topicId, level, count, isFirst }): UpdateReturn => {
          const url = specUrl({ topicId, level, count, seed })
          // NOTE: the first seed replaces the seedless URL so Back does not
          // land on it and immediately generate another worksheet.
          return {
            model,
            commands: [
              isFirst
                ? ReplaceWorksheetUrl({ url })
                : PushWorksheetUrl({ url }),
            ],
          }
        },
      }),

    CompletedReplaceWorksheetUrl: () => ({ model }),
    CompletedPushWorksheetUrl: () => ({ model }),

    CompletedGenerateWorksheet: ({ spec, problems }) => {
      if (!isShowing(model.sheet, spec)) {
        return { model }
      }
      return {
        model: modifyFields(model, {
          focusQuestion: () => 0,
          sheet: () =>
            Sheet.Ready({
              spec,
              problems,
              responses: Array.map(problems, Entry.emptyResponse),
              marking: 'Unmarked',
            }),
        }),
      }
    },

    UpdatedAnswer: ({ question, part, value }) => ({
      model: modifyReady(model, ready =>
        setPart(
          ready,
          question,
          part,
          maskedValue(ready, question, part, value),
        ),
      ),
    }),

    SelectedChoice: ({ question, part, value }) => ({
      model: modifyReady(model, ready => {
        const isSelected = pipe(
          Array.get(ready.responses, question),
          Option.flatMap(parts => Array.get(parts, part)),
          Option.exists(current => current === value),
        )
        return setPart(ready, question, part, isSelected ? '' : value)
      }),
    }),

    PressedEnterInAnswer: ({ question, part }) =>
      Sheet.match<UpdateReturn>(model.sheet, {
        Idle: () => ({ model }),
        UnknownTopic: () => ({ model }),
        AwaitingSeed: () => ({ model }),
        Generating: () => ({ model }),
        Ready: ready => {
          if (model.viewMode === 'Focus') {
            return Option.match(nextTextBoxInSameQuestion(ready, question, part), {
              onSome: (id): UpdateReturn => ({
                model,
                commands: [FocusAnswer({ selector: `#${id}` })],
              }),
              onNone: (): UpdateReturn => {
                if (question + 1 < ready.problems.length) {
                  const nextIndex = question + 1
                  const nextModel = modifyFields(model, {
                    focusQuestion: () => nextIndex,
                  })
                  return Option.match(firstTextBoxIn(ready, nextIndex), {
                    onNone: (): UpdateReturn => ({ model: nextModel }),
                    onSome: (id): UpdateReturn => ({
                      model: nextModel,
                      commands: [FocusAnswer({ selector: `#${id}` })],
                    }),
                  })
                }
                return {
                  model: setSheet(
                    model,
                    modifyFields(ready, { marking: (): Marking => 'Marked' }),
                  ),
                }
              },
            })
          }

          return Option.match(nextAnswerBox(ready, question, part), {
            onNone: (): UpdateReturn => ({
              model: setSheet(
                model,
                modifyFields(ready, { marking: (): Marking => 'Marked' }),
              ),
            }),
            onSome: (id): UpdateReturn => ({
              model,
              commands: [FocusAnswer({ selector: `#${id}` })],
            }),
          })
        },
      }),

    CompletedFocusAnswer: () => ({ model }),

    ClickedCheckAnswers: () => ({
      model: modifyReady(model, ready =>
        modifyFields(ready, { marking: (): Marking => 'Marked' }),
      ),
    }),

    ClickedClearAnswers: () => ({
      model: modifyReady(model, ready =>
        modifyFields(ready, {
          marking: (): Marking => 'Unmarked',
          responses: () => Array.map(ready.problems, Entry.emptyResponse),
        }),
      ),
    }),

    ClickedRetryMissed: () =>
      Sheet.match<UpdateReturn>(model.sheet, {
        Idle: () => ({ model }),
        UnknownTopic: () => ({ model }),
        AwaitingSeed: () => ({ model }),
        Generating: () => ({ model }),
        Ready: ready => {
          const nextResponses = Array.map(ready.problems, (problem, index) => {
            const verdict = verdictOf(ready, index)
            if (verdict._tag === 'Correct') {
              return Option.getOrElse(
                Array.get(ready.responses, index),
                () => Entry.emptyResponse(problem),
              )
            }
            return Entry.emptyResponse(problem)
          })
          const firstMissed = Option.getOrElse(
            Array.findFirstIndex(
              ready.problems,
              (_, index) => verdictOf(ready, index)._tag !== 'Correct',
            ),
            () => 0,
          )
          return {
            model: modifyFields(model, {
              focusQuestion: () => firstMissed,
              sheet: () =>
                modifyFields(ready, {
                  marking: (): Marking => 'Unmarked',
                  responses: () => nextResponses,
                }),
            }),
          }
        },
      }),

    ClickedToggleAnswerKey: () => ({
      model: modifyFields(model, {
        answerKey: answerKey => (answerKey === 'Shown' ? 'Hidden' : 'Shown'),
      }),
    }),

    ClickedTogglePrintedKey: () => ({
      model: modifyFields(model, {
        printedKey: printedKey =>
          printedKey === 'Included' ? 'Excluded' : 'Included',
      }),
    }),

    SelectedPrintColumns: ({ columns }) => ({
      model: modifyFields(model, { printColumns: () => columns }),
    }),

    SelectedPrintSpacing: ({ spacing }) => ({
      model: modifyFields(model, { printSpacing: () => spacing }),
    }),

    ClickedToggleStudentHeader: () => ({
      model: modifyFields(model, {
        studentHeader: current => (current === 'Shown' ? 'Hidden' : 'Shown'),
      }),
    }),

    ClickedTogglePrintPreview: () => ({
      model: modifyFields(model, {
        viewMode: current =>
          current === 'PrintPreview' ? 'Interactive' : 'PrintPreview',
      }),
    }),

    SelectedViewMode: ({ mode }) => ({
      model: modifyFields(model, { viewMode: () => mode }),
    }),

    SelectedFocusQuestion: ({ question }) =>
      Sheet.match<UpdateReturn>(model.sheet, {
        Idle: () => ({ model }),
        UnknownTopic: () => ({ model }),
        AwaitingSeed: () => ({ model }),
        Generating: () => ({ model }),
        Ready: ready => ({
          model: modifyFields(model, {
            focusQuestion: () => clampFocusIndex(ready, question),
          }),
        }),
      }),

    ClickedNewQuestions: () => ({ model, commands: [GenerateSeed()] }),

    ClickedCopyLink: () => ({ model, commands: [CopyWorksheetLink()] }),

    SucceededCopyWorksheetLink: () => ({
      model: modifyFields(model, { linkCopy: (): LinkCopy => 'Copied' }),
      commands: [WaitAfterCopy()],
    }),

    FailedCopyWorksheetLink: () => ({
      model: modifyFields(model, { linkCopy: (): LinkCopy => 'Failed' }),
      commands: [WaitAfterCopy()],
    }),

    CompletedWaitAfterCopy: () => ({
      model: modifyFields(model, { linkCopy: (): LinkCopy => 'Idle' }),
    }),

    SelectedLatexFormat: ({ format }) => ({
      model: modifyFields(model, { latexFormat: () => format }),
    }),

    ClickedToggleLatexAnswers: () => ({
      model: modifyFields(model, {
        latexAnswers: current =>
          current === 'Included' ? 'Excluded' : 'Included',
      }),
    }),

    ClickedToggleInlineLatex: () => ({
      model: modifyFields(model, {
        inlineLatex: current => (current === 'Shown' ? 'Hidden' : 'Shown'),
      }),
    }),

    ClickedCopyLatex: ({ source }) => ({
      model,
      commands: [CopyLatex({ source })],
    }),

    SucceededCopyLatex: () => ({
      model: modifyFields(model, { latexCopy: (): LinkCopy => 'Copied' }),
      commands: [WaitAfterLatexCopy()],
    }),

    FailedCopyLatex: () => ({
      model: modifyFields(model, { latexCopy: (): LinkCopy => 'Failed' }),
      commands: [WaitAfterLatexCopy()],
    }),

    CompletedWaitAfterLatexCopy: () => ({
      model: modifyFields(model, { latexCopy: (): LinkCopy => 'Idle' }),
    }),

    ClickedPrint: () => ({ model, commands: [PrintPage()] }),

    CompletedPrintPage: () => ({ model }),
  })

/** Tells the worksheet page that the route changed. The page derives which
 *  worksheet to show from the route and returns the Commands that build it. */
export const informRouteChanged = (model: Model, route: WorksheetRoute) =>
  update(model, Message.ChangedRoute({ route }))

// VIEW

const SECONDARY_BUTTON =
  'inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-edge bg-surface px-4 text-sm font-medium text-ink transition-colors duration-150 hover:border-accent hover:text-accent cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

const PRIMARY_BUTTON =
  'inline-flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-accent px-5 text-sm font-semibold text-on-accent transition-colors duration-150 hover:bg-accent-strong cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

const answeredCount = (ready: ReadySheet): number =>
  Array.filter(ready.responses, parts =>
    Array.some(parts, part => part.trim() !== ''),
  ).length

const isQuestionAnswered = (ready: ReadySheet, question: number): boolean =>
  pipe(
    Array.get(ready.responses, question),
    Option.exists(parts => Array.some(parts, part => part.trim() !== '')),
  )

const spacingClasses = (
  spacing: PrintSpacing,
  isPaper: boolean,
): string => {
  if (spacing === 'Compact') {
    return isPaper ? 'py-2.5' : 'print:pt-2 print:pb-2.5'
  }
  if (spacing === 'Roomy') {
    return isPaper ? 'pt-3 pb-12' : 'print:pt-3 print:pb-12'
  }
  return isPaper ? 'pt-2.5 pb-6' : 'print:pt-2.5 print:pb-6'
}

const columnClasses = (columns: PrintColumns, isPaper: boolean): string => {
  if (isPaper) {
    return columns === 'One'
      ? 'grid grid-cols-1 gap-y-0'
      : 'grid grid-cols-1 gap-x-8 gap-y-0 sm:grid-cols-2 print:grid-cols-2'
  }
  const printCols = columns === 'One' ? 'print:grid-cols-1' : 'print:grid-cols-2'
  return `grid grid-cols-[repeat(auto-fill,minmax(min(100%,380px),1fr))] gap-3.5 ${printCols} print:gap-x-8 print:gap-y-0`
}

type TextBox = Extract<Entry.Box, { _tag: 'Text' }>
type ChoiceBox = Extract<Entry.Box, { _tag: 'Choice' }>
type TickBox = Extract<Entry.Box, { _tag: 'Tick' }>

const textBoxView = (
  question: number,
  part: number,
  box: TextBox,
  label: string,
  isStacked: boolean,
  isPaper: boolean,
  isFocus: boolean,
  value: string,
  h: HtmlBuilder<Message>,
): Html => {
  if (isPaper) {
    return h.span(
      [
        h.AriaLabel(`Question ${question + 1}: ${label}`),
        h.Class(
          `inline-flex h-8 items-end justify-center font-math text-lg font-medium text-ink tabular-nums ${isStacked ? '' : 'border-b-[1.5px] border-ink'} ${box.width === 'Wide' ? 'w-32' : 'w-12'}`,
        ),
      ],
      [value],
    )
  }

  const sizeClass = isFocus
    ? `${box.width === 'Wide' ? 'w-40' : 'w-16'} h-12 text-2xl`
    : `${box.width === 'Wide' ? 'w-32' : 'w-12 sm:w-13'} h-10 text-xl`

  return h.input([
    h.Id(answerBoxId(question, part)),
    h.Type('text'),
    h.InputMode(box.inputMode),
    h.Maxlength(box.maxLength),
    h.Autocomplete('off'),
    h.Value(value),
    h.AriaLabel(`Question ${question + 1}: ${label}`),
    h.OnInput(nextValue =>
      Message.UpdatedAnswer({ question, part, value: nextValue }),
    ),
    h.OnKeyDownPreventDefault(key =>
      key === 'Enter'
        ? Option.some(Message.PressedEnterInAnswer({ question, part }))
        : Option.none(),
    ),
    h.Class(
      `${sizeClass} rounded-lg border-[1.5px] border-field bg-surface text-center font-math font-medium text-ink tabular-nums transition-colors duration-150 focus:border-accent focus:ring-2 focus:ring-accent/20 outline-none print:h-8 print:rounded-none print:border-0 print:bg-transparent print:text-lg ${isStacked ? '' : 'print:border-b-[1.5px] print:border-ink'} ${box.width === 'Wide' ? 'print:w-32' : 'print:w-12'}`,
    ),
  ])
}

const choiceView = (
  question: number,
  part: number,
  box: ChoiceBox,
  label: string,
  isPaper: boolean,
  isFocus: boolean,
  selected: string,
  h: HtmlBuilder<Message>,
): Html => {
  const paperSlot = h.span(
    [
      h.Class(
        `${isPaper ? 'inline-flex' : 'hidden print:inline-flex'} h-8 w-10 items-center justify-center rounded-full border-[1.5px] border-ink/70 font-math text-lg font-medium text-ink`,
      ),
    ],
    [selected],
  )

  return h.span(
    [
      h.Class('inline-flex items-center gap-1.5'),
      h.Role('group'),
      h.AriaLabel(`Question ${question + 1}: ${label}`),
    ],
    [
      paperSlot,
      ...(isPaper
        ? []
        : box.options.map(option =>
            h.keyed('button')(
              option.value,
              [
                h.Type('button'),
                h.AriaPressed(selected === option.value ? 'true' : 'false'),
                h.AriaLabel(option.label),
                h.OnClick(
                  Message.SelectedChoice({
                    question,
                    part,
                    value: option.value,
                  }),
                ),
                h.Class(
                  `${isFocus ? 'size-12 text-2xl' : 'size-11 text-xl'} rounded-lg border font-math transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent print:hidden ${selected === option.value ? 'border-accent bg-accent font-semibold text-on-accent' : 'border-edge bg-surface text-ink hover:border-accent'}`,
                ),
              ],
              [option.value],
            ),
          )),
    ],
  )
}

const tickBoxView = (
  isTicked: boolean,
  isPaper: boolean,
  h: HtmlBuilder<Message>,
): Html => {
  const square = isPaper
    ? 'flex size-5 shrink-0 items-center justify-center border-[1.5px] border-ink bg-transparent text-ink'
    : `flex size-6 shrink-0 items-center justify-center rounded-md border-2 transition-colors duration-150 print:size-5 print:rounded-none print:border-[1.5px] print:border-ink ${isTicked ? 'border-accent bg-accent text-on-accent print:bg-transparent print:text-ink' : 'border-field bg-surface print:bg-transparent'}`
  return isTicked
    ? h.span([h.Class(square)], [iconView('check', h)])
    : h.span([h.Class(square)])
}

const tickView = (
  question: number,
  part: number,
  box: TickBox,
  isPaper: boolean,
  selected: string,
  h: HtmlBuilder<Message>,
): Html =>
  h.span(
    [
      h.Class('inline-flex flex-wrap items-center gap-x-6 gap-y-2.5'),
      h.Role('group'),
      h.AriaLabel(`Question ${question + 1}: ${box.label}`),
    ],
    box.options.map(option =>
      h.keyed('button')(
        option.value,
        [
          h.Type('button'),
          h.Role('checkbox'),
          h.AriaChecked(selected === option.value),
          h.OnClick(
            Message.SelectedChoice({ question, part, value: option.value }),
          ),
          h.Class(
            `inline-flex items-center gap-2.5 font-sans text-ink ${isPaper ? 'pointer-events-none text-base' : 'cursor-pointer text-lg print:text-base'}`,
          ),
        ],
        [tickBoxView(selected === option.value, isPaper, h), option.label],
      ),
    ),
  )

/** Draws a problem's Answer layout, box by box. Boxes are numbered in reading
 *  order, so two boxes of the same kind stay apart, and so do their labels. */
const answerEntryView = (
  problem: Problem.Problem,
  question: number,
  parts: ReadonlyArray<string>,
  isPaper: boolean,
  isFocus: boolean,
  h: HtmlBuilder<Message>,
): Html => {
  const labels = Entry.labels(problem)
  const boxView = (
    field: Entry.Field,
    part: number,
    isStacked: boolean,
  ): Html => {
    const box = Entry.box(field)
    const label = Option.getOrElse(Array.get(labels, part), () => box.label)
    const value = Option.getOrElse(Array.get(parts, part), () => '')
    if (box._tag === 'Text') {
      return textBoxView(
        question,
        part,
        box,
        label,
        isStacked,
        isPaper,
        isFocus,
        value,
        h,
      )
    }
    if (box._tag === 'Choice') {
      return choiceView(question, part, box, label, isPaper, isFocus, value, h)
    }
    return tickView(question, part, box, isPaper, value, h)
  }

  const slots = Entry.layout(problem)
  const [, views] = Array.mapAccum(slots, 0, (part, slot) =>
    Entry.Slot.match<Entry.Field, readonly [number, Html]>(slot, {
      Box: ({ field }) => [part + 1, boxView(field, part, false)],
      Symbol: ({ text }) => [part, h.span([h.Class('text-muted')], [text])],
      Stacked: ({ over, under }) => [
        part + 2,
        stackedView(
          boxView(over.field, part, true),
          boxView(under.field, part + 1, true),
          h,
        ),
      ],
    }),
  )

  // NOTE: a lone box stands on its own; anything else is kept together, and
  // only a row too long for the page, such as a list of factors, wraps.
  const [only] = slots
  return slots.length === 1 && only?._tag === 'Box'
    ? Option.getOrElse(Array.head(views), () => h.empty)
    : h.span([h.Class('inline-flex flex-wrap items-center gap-1.5')], views)
}

const modelAnswerView = (
  label: string,
  answer: Problem.Answer,
  h: HtmlBuilder<Message>,
): Html =>
  h.span(
    [h.Class('inline-flex items-center gap-1.5 text-ink')],
    [label, ...tokensView(Problem.answerTokens(answer), h)],
  )

const feedbackView = (
  verdict: Check.Verdict,
  answer: Problem.Answer,
  indentClass: string,
  h: HtmlBuilder<Message>,
): Html => {
  const line = (
    tone: string,
    icon: Html,
    children: ReadonlyArray<Html | string>,
  ): Html =>
    h.p(
      [
        h.Class(
          `${indentClass} flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm font-medium print:hidden ${tone}`,
        ),
      ],
      [icon, ...children],
    )

  return Check.Verdict.match<Html>(verdict, {
    Empty: () =>
      line('text-muted', h.empty, [
        h.span([h.Class('shrink-0')], ['Not answered.']),
        modelAnswerView('Answer:', answer, h),
      ]),
    Correct: () => line('text-good', iconView('check', h), ['Correct']),
    Almost: ({ hint }) =>
      line('text-warn', iconView('alert', h), [
        h.span([h.Class('min-w-0 flex-1')], [hint]),
      ]),
    Invalid: ({ hint }) =>
      line('text-bad', iconView('cross', h), [
        h.span([h.Class('min-w-0 flex-1')], [hint]),
      ]),
    Incorrect: () =>
      line('text-bad', iconView('cross', h), [
        modelAnswerView('The answer is', answer, h),
      ]),
  })
}

const questionTone = (marking: Marking, verdict: Check.Verdict): string => {
  if (marking === 'Unmarked') {
    return 'border-line bg-surface'
  }
  return Check.Verdict.match<string>(verdict, {
    Empty: () => 'border-line bg-surface',
    Correct: () => 'border-good-edge bg-good-soft',
    Almost: () => 'border-warn-edge bg-warn-soft',
    Invalid: () => 'border-bad-edge bg-bad-soft',
    Incorrect: () => 'border-bad-edge bg-bad-soft',
  })
}

/** The words of a question, without any table. */
const wordsOf = (
  tokens: ReadonlyArray<Problem.Token>,
): ReadonlyArray<Problem.Token> =>
  Array.filter(tokens, token => !Problem.Token.guards.Table(token))

/** A table question: its words, then the table, then the answer box beneath. */
const tableBodyView = (
  tokens: ReadonlyArray<Problem.Token>,
  rows: ReadonlyArray<ReadonlyArray<Problem.Cell>>,
  number: Html,
  entry: Html,
  isPaper: boolean,
  isFocus: boolean,
  h: HtmlBuilder<Message>,
): Html =>
  h.div(
    [h.Class(isFocus ? 'flex flex-col gap-5' : 'flex flex-col gap-3')],
    [
      h.div(
        [
          h.Class(
            `flex items-baseline ${isPaper ? 'gap-2' : 'gap-3 print:gap-2'}`,
          ),
        ],
        [
          number,
          h.p(
            [
              h.Class(
                `leading-relaxed text-ink text-pretty ${isPaper ? 'text-[15px]' : isFocus ? 'text-xl' : 'text-[17px] print:text-[15px]'}`,
              ),
            ],
            proseView(wordsOf(tokens), h),
          ),
        ],
      ),
      h.div(
        [h.Class(isFocus ? '' : isPaper ? 'ml-8' : 'ml-9 print:ml-8')],
        [tableView(rows, blankView(h), h)],
      ),
      h.div(
        [
          h.Class(
            isFocus
              ? 'font-math text-2xl font-medium'
              : isPaper
                ? 'ml-8 font-math text-lg font-medium'
                : 'ml-9 font-math text-2xl font-medium print:ml-8 print:text-lg',
          ),
        ],
        [entry],
      ),
    ],
  )

const inlineLatexText = (problem: Problem.Problem): string =>
  Problem.isProse(problem.tokens) ||
  Array.some(problem.tokens, Problem.Token.guards.Table) ||
  Array.some(problem.tokens, Problem.Token.guards.Diagram)
    ? Latex.questionLatex(problem)
    : `$${Latex.inlineFormulaLatex(problem)}$`

const inlineLatexView = (
  problem: Problem.Problem,
  indentClass: string,
  h: HtmlBuilder<Message>,
): Html =>
  h.div(
    [
      h.Class(
        `${indentClass} flex items-center gap-2 overflow-x-auto rounded-lg border border-line/80 bg-paper px-2.5 py-1.5 font-mono text-xs text-muted print:hidden`,
      ),
    ],
    [
      h.span([h.Class('shrink-0 font-semibold text-accent')], ['TeX']),
      h.code(
        [h.Class('whitespace-nowrap text-ink select-all')],
        [inlineLatexText(problem)],
      ),
    ],
  )

const problemBodyView = (
  problem: Problem.Problem,
  number: Html,
  entry: Html,
  isPaper: boolean,
  isFocus: boolean,
  h: HtmlBuilder<Message>,
): Html =>
  Option.match(Array.findFirst(problem.tokens, Problem.Token.guards.Table), {
    onSome: ({ rows }) =>
      tableBodyView(problem.tokens, rows, number, entry, isPaper, isFocus, h),
    onNone: () =>
      Problem.isProse(problem.tokens)
        ? h.div(
            [h.Class(isFocus ? 'flex flex-col gap-5' : 'flex flex-col gap-3')],
            [
              h.div(
                [
                  h.Class(
                    `flex items-baseline ${isPaper ? 'gap-2' : 'gap-3 print:gap-2'}`,
                  ),
                ],
                [
                  number,
                  h.p(
                    [
                      h.Class(
                        `leading-relaxed text-ink text-pretty ${isPaper ? 'text-[15px]' : isFocus ? 'text-xl' : 'text-[17px] print:text-[15px]'}`,
                      ),
                    ],
                    proseView(problem.tokens, h),
                  ),
                ],
              ),
              h.div(
                [
                  h.Class(
                    isFocus
                      ? 'font-math text-2xl font-medium'
                      : isPaper
                        ? 'ml-8 font-math text-lg font-medium'
                        : 'ml-9 font-math text-2xl font-medium print:ml-8 print:text-lg',
                  ),
                ],
                [entry],
              ),
            ],
          )
        : h.div(
            [
              h.Class(
                isFocus
                  ? 'flex flex-wrap items-center gap-x-3.5 gap-y-3 font-math text-[34px] font-medium text-ink sm:text-[42px]'
                  : isPaper
                    ? 'flex flex-wrap items-center gap-x-2 gap-y-2 font-math text-[20px] font-medium text-ink'
                    : 'flex flex-wrap items-center gap-x-3 gap-y-2 font-math text-[26px] font-medium text-ink print:gap-x-2 print:text-[20px]',
              ),
            ],
            [
              number,
              ...Problem.withAnswer(
                problem.tokens,
                token => tokenView(token, h),
                h.span([h.Class('font-math text-muted')], ['=']),
                [entry],
              ),
            ],
          ),
  })

const questionView = (
  model: Model,
  ready: ReadySheet,
  problem: Problem.Problem,
  question: number,
  isPaper: boolean,
  h: HtmlBuilder<Message>,
): Html => {
  const parts = Option.getOrElse(
    Array.get(ready.responses, question),
    (): ReadonlyArray<string> => [],
  )
  const verdict = verdictOf(ready, question)
  const number = h.span(
    [
      h.Class(
        'w-6 shrink-0 font-mono text-xs font-medium text-muted tabular-nums',
      ),
    ],
    [`${question + 1}.`],
  )
  const entry = answerEntryView(problem, question, parts, isPaper, false, h)
  const body = problemBodyView(problem, number, entry, isPaper, false, h)

  const spaceClass = spacingClasses(model.printSpacing, isPaper)
  const cardClass = isPaper
    ? `flex break-inside-avoid flex-col gap-2 border-b border-line px-0 ${spaceClass}`
    : `flex break-inside-avoid flex-col gap-2.5 rounded-xl border px-4 py-4 transition-colors duration-150 print:rounded-none print:border-0 print:border-b print:border-line print:bg-white print:px-0 ${spaceClass} ${questionTone(ready.marking, verdict)}`

  return h.keyed('li')(
    Problem.questionText(problem),
    [h.Class(cardClass)],
    [
      body,
      !isPaper && model.inlineLatex === 'Shown'
        ? inlineLatexView(problem, 'ml-9', h)
        : h.empty,
      !isPaper && ready.marking === 'Marked'
        ? feedbackView(verdict, problem.answer, 'ml-9', h)
        : h.empty,
    ],
  )
}

type Tally = Readonly<{
  correct: number
  almost: number
  wrong: number
  empty: number
}>

const tallyOf = (ready: ReadySheet): Tally => {
  const verdicts = ready.problems.map((_, question) =>
    verdictOf(ready, question),
  )
  const count = (tags: ReadonlyArray<Check.Verdict['_tag']>): number =>
    Array.filter(verdicts, verdict => Array.contains(tags, verdict._tag)).length

  return {
    correct: count(['Correct']),
    almost: count(['Almost']),
    wrong: count(['Incorrect', 'Invalid']),
    empty: count(['Empty']),
  }
}

const tallyRowView = (
  swatch: string,
  label: string,
  value: number,
  h: HtmlBuilder<Message>,
): Html =>
  h.li(
    [h.Class('flex items-center justify-between text-sm')],
    [
      h.span(
        [h.Class('inline-flex items-center gap-2 text-muted')],
        [h.span([h.Class(`size-2.5 rounded-xs ${swatch}`)]), label],
      ),
      h.span([h.Class('font-semibold text-ink tabular-nums')], [`${value}`]),
    ],
  )

const scoreBarSegmentView = (
  count: number,
  total: number,
  colorClass: string,
  h: HtmlBuilder<Message>,
): Html => {
  if (count <= 0 || total <= 0) {
    return h.empty
  }
  const percent = (count / total) * 100
  return h.span([
    h.Class(`h-full ${colorClass}`),
    h.Style({ width: `${percent}%` }),
  ])
}

const scoreView = (ready: ReadySheet, h: HtmlBuilder<Message>): Html => {
  const tally = tallyOf(ready)
  const total = ready.problems.length

  return h.div(
    [h.Class('flex flex-col gap-4'), h.AriaLive('polite')],
    [
      h.div(
        [h.Class('flex flex-col gap-1')],
        [
          h.span([h.Class('text-xs font-semibold text-muted')], ['Score']),
          h.span(
            [
              h.Class(
                'font-display text-[44px] leading-none font-semibold tracking-tight tabular-nums',
              ),
            ],
            [
              `${tally.correct} `,
              h.span(
                [h.Class('text-2xl font-medium text-muted')],
                [`/ ${total}`],
              ),
            ],
          ),
        ],
      ),
      h.div(
        [
          h.AriaHidden(true),
          h.Class('flex h-2 w-full overflow-hidden rounded-full bg-ground'),
        ],
        [
          scoreBarSegmentView(tally.correct, total, 'bg-good-bar', h),
          scoreBarSegmentView(tally.almost, total, 'bg-warn-edge', h),
          scoreBarSegmentView(tally.wrong, total, 'bg-bad', h),
          scoreBarSegmentView(tally.empty, total, 'bg-edge', h),
        ],
      ),
      h.ul(
        [h.Class('flex flex-col gap-2 border-t border-line pt-3')],
        [
          tallyRowView('bg-good-bar', 'Correct', tally.correct, h),
          tallyRowView('bg-warn-edge', 'Nearly right', tally.almost, h),
          tallyRowView('bg-bad', 'Wrong', tally.wrong, h),
          tallyRowView('bg-edge', 'Not answered', tally.empty, h),
        ],
      ),
    ],
  )
}

const segmentedButton = (
  key: string,
  label: string,
  isSelected: boolean,
  onClick: Message,
  h: HtmlBuilder<Message>,
): Html =>
  h.keyed('button')(
    key,
    [
      h.Type('button'),
      h.AriaPressed(isSelected ? 'true' : 'false'),
      h.OnClick(onClick),
      h.Class(
        `flex h-9 flex-1 items-center justify-center whitespace-nowrap rounded-lg px-2.5 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${isSelected ? 'bg-surface font-semibold text-ink shadow-xs' : 'text-muted hover:text-ink'}`,
      ),
    ],
    [label],
  )

const printLayoutPanelView = (
  model: Model,
  h: HtmlBuilder<Message>,
): Html => {
  const isPreview = model.viewMode === 'PrintPreview'

  return h.div(
    [
      h.Class(
        'flex flex-col gap-4 rounded-xl border border-line bg-surface p-5',
      ),
    ],
    [
      h.div(
        [h.Class('flex items-center justify-between gap-2')],
        [
          h.h2(
            [h.Class('font-display text-base font-semibold text-ink')],
            ['Print layout'],
          ),
          h.span([h.Class('text-xs text-muted')], ['A4 / Letter']),
        ],
      ),
      h.div(
        [h.Class('flex flex-col gap-1.5')],
        [
          h.span(
            [
              h.Id('print-columns-label'),
              h.Class('text-xs font-medium text-muted'),
            ],
            ['Columns'],
          ),
          h.div(
            [
              h.Role('group'),
              h.AriaLabelledBy('print-columns-label'),
              h.Class('flex gap-1 rounded-[10px] bg-ground p-1'),
            ],
            [
              segmentedButton(
                'cols-one',
                '1 column',
                model.printColumns === 'One',
                Message.SelectedPrintColumns({ columns: 'One' }),
                h,
              ),
              segmentedButton(
                'cols-two',
                '2 columns',
                model.printColumns === 'Two',
                Message.SelectedPrintColumns({ columns: 'Two' }),
                h,
              ),
            ],
          ),
        ],
      ),
      h.div(
        [h.Class('flex flex-col gap-1.5')],
        [
          h.span(
            [
              h.Id('print-spacing-label'),
              h.Class('text-xs font-medium text-muted'),
            ],
            ['Work space'],
          ),
          h.div(
            [
              h.Role('group'),
              h.AriaLabelledBy('print-spacing-label'),
              h.Class('flex gap-1 rounded-[10px] bg-ground p-1'),
            ],
            [
              segmentedButton(
                'space-compact',
                'Compact',
                model.printSpacing === 'Compact',
                Message.SelectedPrintSpacing({ spacing: 'Compact' }),
                h,
              ),
              segmentedButton(
                'space-standard',
                'Standard',
                model.printSpacing === 'Standard',
                Message.SelectedPrintSpacing({ spacing: 'Standard' }),
                h,
              ),
              segmentedButton(
                'space-roomy',
                'Roomy',
                model.printSpacing === 'Roomy',
                Message.SelectedPrintSpacing({ spacing: 'Roomy' }),
                h,
              ),
            ],
          ),
        ],
      ),
      h.div(
        [h.Class('flex flex-col gap-1 border-t border-line pt-3')],
        [
          h.label(
            [
              h.Class(
                'flex min-h-10 cursor-pointer items-center gap-2.5 text-sm text-ink',
              ),
            ],
            [
              h.input([
                h.Type('checkbox'),
                h.Checked(model.studentHeader === 'Shown'),
                h.OnClick(Message.ClickedToggleStudentHeader()),
                h.Class('size-4 accent-accent'),
              ]),
              'Show name & date header',
            ],
          ),
          h.label(
            [
              h.Class(
                'flex min-h-10 cursor-pointer items-center gap-2.5 text-sm text-ink',
              ),
            ],
            [
              h.input([
                h.Type('checkbox'),
                h.Checked(model.printedKey === 'Included'),
                h.OnClick(Message.ClickedTogglePrintedKey()),
                h.Class('size-4 accent-accent'),
              ]),
              'Include the answer key when printing',
            ],
          ),
        ],
      ),
      h.div(
        [h.Class('flex flex-col gap-2.5 pt-1')],
        [
          h.button(
            [
              h.Type('button'),
              h.AriaPressed(isPreview ? 'true' : 'false'),
              h.OnClick(Message.ClickedTogglePrintPreview()),
              h.Class(
                `inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border px-4 text-sm font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${isPreview ? 'border-accent bg-accent-soft text-accent' : 'border-edge bg-surface text-ink hover:border-accent hover:text-accent'}`,
              ),
            ],
            [
              iconView('preview', h),
              isPreview ? 'Exit print preview' : 'Preview print layout',
            ],
          ),
          h.button(
            [
              h.Type('button'),
              h.OnClick(Message.ClickedPrint()),
              h.Class(isPreview ? PRIMARY_BUTTON : SECONDARY_BUTTON),
            ],
            [iconView('print', h), 'Print worksheet'],
          ),
        ],
      ),
    ],
  )
}

const resultsView = (
  model: Model,
  ready: ReadySheet,
  h: HtmlBuilder<Message>,
): Html => {
  const answered = answeredCount(ready)
  const total = ready.problems.length
  const progressPct = total > 0 ? Math.round((answered / total) * 100) : 0
  const tally = tallyOf(ready)
  const hasMissed = ready.marking === 'Marked' && tally.correct < total

  return h.aside(
    [
      h.AriaLabel('Results'),
      h.Class(
        'flex max-w-full flex-[1_1_280px] flex-col gap-4 lg:sticky lg:top-22 print:hidden',
      ),
    ],
    [
      model.viewMode !== 'PrintPreview' && model.viewMode !== 'Latex'
        ? h.div(
            [
              h.Class(
                'flex flex-col gap-3.5 rounded-xl border border-line bg-surface p-5',
              ),
            ],
            [
              ready.marking === 'Marked'
                ? scoreView(ready, h)
                : h.div(
                    [h.Class('flex flex-col gap-2.5')],
                    [
                      h.div(
                        [h.Class('flex items-baseline justify-between gap-2')],
                        [
                          h.span(
                            [
                              h.Class(
                                'font-display text-base font-semibold text-ink',
                              ),
                            ],
                            ['Check your work'],
                          ),
                          h.span(
                            [
                              h.Class(
                                'font-mono text-xs text-muted tabular-nums',
                              ),
                            ],
                            [`${answered}/${total}`],
                          ),
                        ],
                      ),
                      h.div(
                        [
                          h.AriaHidden(true),
                          h.Class(
                            'h-1.5 w-full overflow-hidden rounded-full bg-ground',
                          ),
                        ],
                        [
                          h.div([
                            h.Class(
                              'h-full rounded-full bg-accent transition-[width] duration-150',
                            ),
                            h.Style({ width: `${progressPct}%` }),
                          ]),
                        ],
                      ),
                      h.p(
                        [h.Class('text-sm leading-relaxed text-muted')],
                        [
                          'Fill in your answers, then check them. Press Enter to jump to the next box.',
                        ],
                      ),
                    ],
                  ),
              h.button(
                [
                  h.Type('button'),
                  h.OnClick(Message.ClickedCheckAnswers()),
                  h.Class(PRIMARY_BUTTON),
                ],
                ['Check answers'],
              ),
              hasMissed
                ? h.button(
                    [
                      h.Type('button'),
                      h.OnClick(Message.ClickedRetryMissed()),
                      h.Class(SECONDARY_BUTTON),
                    ],
                    [iconView('refresh', h), 'Retry missed'],
                  )
                : h.empty,
              h.button(
                [
                  h.Type('button'),
                  h.OnClick(Message.ClickedClearAnswers()),
                  h.Class(SECONDARY_BUTTON),
                ],
                ['Clear answers'],
              ),
              h.button(
                [
                  h.Type('button'),
                  h.AriaPressed(model.answerKey === 'Shown' ? 'true' : 'false'),
                  h.OnClick(Message.ClickedToggleAnswerKey()),
                  h.Class(
                    'h-10 rounded-lg text-sm font-medium text-accent transition-colors duration-150 hover:text-accent-strong cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                  ),
                ],
                [
                  model.answerKey === 'Shown'
                    ? 'Hide answer key'
                    : 'Show answer key',
                ],
              ),
            ],
          )
        : h.empty,
      printLayoutPanelView(model, h),
    ],
  )
}

const linkTo = (
  spec: Catalog.WorksheetSpec,
  change: Partial<Pick<Catalog.WorksheetSpec, 'level' | 'count'>>,
): string => specUrl({ ...spec, ...change })

const levelPickerView = (
  topic: Topic,
  spec: Catalog.WorksheetSpec,
  h: HtmlBuilder<Message>,
): Html =>
  h.div(
    [h.Class('flex flex-wrap items-center gap-2.5')],
    [
      h.span(
        [h.Id('level-label'), h.Class('text-xs font-semibold text-muted')],
        ['Level'],
      ),
      h.div(
        [
          h.Role('group'),
          h.AriaLabelledBy('level-label'),
          h.Class('flex gap-1'),
        ],
        Array.makeBy(topic.levels.length, index => index + 1).map(level =>
          h.keyed('a')(
            `level-${level}`,
            [
              h.Href(linkTo(spec, { level })),
              h.AriaCurrent(level === spec.level ? 'true' : 'false'),
              h.AriaLabel(`Level ${level}`),
              h.Class(
                `flex size-9 items-center justify-center rounded-lg border text-sm tabular-nums transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${level === spec.level ? 'border-accent bg-accent font-semibold text-on-accent' : 'border-edge bg-surface font-medium text-ink hover:border-accent'}`,
              ),
            ],
            [`${level}`],
          ),
        ),
      ),
    ],
  )

const COUNT_STEP = 4

const countStepperView = (
  spec: Catalog.WorksheetSpec,
  h: HtmlBuilder<Message>,
): Html => {
  const stepLink = (label: string, symbol: string, count: number): Html =>
    h.a(
      [
        h.Href(linkTo(spec, { count: Catalog.clampCount(count) })),
        h.AriaLabel(label),
        h.Class(
          'flex h-9 w-9 items-center justify-center text-base text-ink transition-colors duration-150 hover:bg-ground focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent',
        ),
      ],
      [symbol],
    )

  return h.div(
    [h.Class('flex flex-wrap items-center gap-2.5')],
    [
      h.span([h.Class('text-xs font-semibold text-muted')], ['Questions']),
      h.div(
        [
          h.Class(
            'flex items-center overflow-hidden rounded-lg border border-edge bg-surface',
          ),
        ],
        [
          stepLink('Fewer questions', '−', spec.count - COUNT_STEP),
          h.span(
            [
              h.Class(
                'flex h-9 w-11 items-center justify-center border-x border-edge font-mono text-sm font-semibold tabular-nums',
              ),
            ],
            [`${spec.count}`],
          ),
          stepLink('More questions', '+', spec.count + COUNT_STEP),
        ],
      ),
    ],
  )
}

const modeSwitcherView = (model: Model, h: HtmlBuilder<Message>): Html => {
  const modeButton = (
    mode: ViewMode,
    icon: 'grid' | 'focus' | 'preview' | 'code',
    label: string,
  ): Html => {
    const isActive = model.viewMode === mode
    return h.keyed('button')(
      mode,
      [
        h.Type('button'),
        h.AriaPressed(isActive ? 'true' : 'false'),
        h.OnClick(Message.SelectedViewMode({ mode })),
        h.Class(
          `inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${isActive ? 'bg-surface font-semibold text-ink shadow-xs' : 'text-muted hover:text-ink'}`,
        ),
      ],
      [iconView(icon, h), label],
    )
  }

  return h.div(
    [
      h.Role('group'),
      h.AriaLabel('Worksheet view mode'),
      h.Class(
        'inline-flex flex-wrap shrink-0 items-center gap-1 rounded-xl border border-line bg-paper p-1 print:hidden',
      ),
    ],
    [
      modeButton('Interactive', 'grid', 'Sheet'),
      modeButton('Focus', 'focus', 'Focus'),
      modeButton('PrintPreview', 'preview', 'Print'),
      modeButton('Latex', 'code', 'LaTeX'),
    ],
  )
}

const worksheetCode = (spec: Catalog.WorksheetSpec): string =>
  `Worksheet ${spec.topicId}-${spec.level}-${spec.seed}`

const writeOnLineView = (
  label: string,
  grow: string,
  h: HtmlBuilder<Message>,
): Html =>
  h.span(
    [h.Class(`flex items-end gap-2.5 text-sm font-medium text-ink ${grow}`)],
    [label, h.span([h.Class('h-5 flex-1 border-b-[1.5px] border-ink')])],
  )

const paperScoreBoxView = (
  questionCount: number,
  visibility: string,
  h: HtmlBuilder<Message>,
): Html =>
  h.div(
    [
      h.Class(
        `${visibility} h-14 w-24 shrink-0 flex-col items-end justify-between rounded-lg border-[1.5px] border-ink px-2.5 py-1.5`,
      ),
    ],
    [
      h.span([h.Class('text-[10px] font-medium text-muted')], ['Score']),
      h.span(
        [
          h.Class(
            'font-display text-lg leading-none font-semibold text-ink tabular-nums',
          ),
        ],
        [`/ ${questionCount}`],
      ),
    ],
  )

const paperHeaderView = (
  model: Model,
  topic: Topic,
  spec: Catalog.WorksheetSpec,
  questionCount: number,
  description: string,
  h: HtmlBuilder<Message>,
): Html =>
  h.div(
    [h.Class('mb-4 flex flex-col gap-5')],
    [
      h.div(
        [
          h.Class(
            'flex items-end justify-between gap-6 border-b-2 border-ink pb-3.5',
          ),
        ],
        [
          h.div(
            [h.Class('flex min-w-0 flex-col gap-1')],
            [
              h.h2(
                [
                  h.Class(
                    'font-display text-2xl leading-tight font-semibold tracking-tight text-ink',
                  ),
                ],
                [topic.title],
              ),
              h.p(
                [h.Class('text-sm text-muted')],
                [`Level ${spec.level} · ${description}`],
              ),
            ],
          ),
          paperScoreBoxView(questionCount, 'flex', h),
        ],
      ),
      model.studentHeader === 'Shown'
        ? h.div(
            [h.Class('flex gap-8 pb-1')],
            [
              writeOnLineView('Name', 'flex-[2]', h),
              writeOnLineView('Date', 'flex-1', h),
            ],
          )
        : h.empty,
    ],
  )

const copyLinkButtonView = (
  linkCopy: LinkCopy,
  h: HtmlBuilder<Message>,
): Html => {
  const label =
    linkCopy === 'Copied'
      ? 'Link copied'
      : linkCopy === 'Failed'
        ? 'Copy failed'
        : 'Copy link'

  return h.button(
    [
      h.Type('button'),
      h.OnClick(Message.ClickedCopyLink()),
      h.Class(
        `inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${linkCopy === 'Copied' ? 'border-good-edge bg-good-soft text-good' : 'border-edge bg-surface text-ink hover:border-accent hover:text-accent'}`,
      ),
    ],
    [iconView(linkCopy === 'Copied' ? 'check' : 'link', h), label],
  )
}

const headingView = (
  model: Model,
  topic: Topic,
  spec: Catalog.WorksheetSpec,
  questionCount: number,
  description: string,
  h: HtmlBuilder<Message>,
): Html => {
  const isPreview = model.viewMode === 'PrintPreview'

  return h.div(
    [
      h.Class(
        `flex flex-col gap-4 ${isPreview ? 'print:hidden' : 'print:mb-4'}`,
      ),
    ],
    [
      h.nav(
        [
          h.AriaLabel('Breadcrumb'),
          h.Class(
            'flex flex-wrap items-center gap-2 text-xs font-medium text-muted print:hidden',
          ),
        ],
        [
          h.a(
            [
              h.Href(libraryRouter()),
              h.Class(
                'text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
              ),
            ],
            ['All topics'],
          ),
          h.span([h.AriaHidden(true)], ['/']),
          h.span([], [topic.strand]),
          h.span([h.AriaHidden(true)], ['/']),
          h.span([], [topic.subStrand]),
          h.span([h.AriaHidden(true)], ['/']),
          h.span([h.Class('text-ink')], [topic.title]),
        ],
      ),
      h.div(
        [
          h.Class(
            'flex flex-wrap items-end justify-between gap-x-8 gap-y-4 print:border-b-2 print:border-ink print:pb-3.5',
          ),
        ],
        [
          h.div(
            [h.Class('flex min-w-0 flex-col gap-1.5')],
            [
              h.h1(
                [
                  h.Class(
                    'font-display text-[32px] leading-[1.12] font-semibold tracking-tight text-balance sm:text-[38px] print:text-2xl',
                  ),
                ],
                [topic.title],
              ),
              h.p(
                [h.Class('text-base text-muted print:text-sm')],
                [`Level ${spec.level} · ${description}`],
              ),
            ],
          ),
          modeSwitcherView(model, h),
          isPreview
            ? h.empty
            : paperScoreBoxView(questionCount, 'hidden print:flex', h),
        ],
      ),
      !isPreview && model.studentHeader === 'Shown'
        ? h.div(
            [h.Class('hidden gap-8 pb-1 print:flex')],
            [
              writeOnLineView('Name', 'flex-[2]', h),
              writeOnLineView('Date', 'flex-1', h),
            ],
          )
        : h.empty,
      h.div(
        [
          h.Class(
            'flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border border-line bg-surface px-4 py-3 print:hidden',
          ),
        ],
        [
          levelPickerView(topic, spec, h),
          countStepperView(spec, h),
          h.div(
            [h.Class('ml-auto flex flex-wrap items-center gap-2')],
            [
              model.viewMode === 'Interactive' || model.viewMode === 'Focus'
                ? h.button(
                    [
                      h.Type('button'),
                      h.AriaPressed(
                        model.inlineLatex === 'Shown' ? 'true' : 'false',
                      ),
                      h.OnClick(Message.ClickedToggleInlineLatex()),
                      h.Class(
                        `inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${model.inlineLatex === 'Shown' ? 'border-accent bg-accent-soft text-accent' : 'border-edge bg-surface text-ink hover:border-accent hover:text-accent'}`,
                      ),
                    ],
                    [iconView('code', h), 'Show LaTeX syntax'],
                  )
                : h.empty,
              h.button(
                [
                  h.Type('button'),
                  h.OnClick(Message.ClickedNewQuestions()),
                  h.Class(
                    'inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-edge bg-surface px-3 text-xs font-medium text-ink transition-colors duration-150 hover:border-accent hover:text-accent cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                  ),
                ],
                [iconView('refresh', h), 'New questions'],
              ),
              copyLinkButtonView(model.linkCopy, h),
              h.span(
                [
                  h.Class(
                    'hidden pl-2 font-mono text-xs text-muted tabular-nums xl:inline',
                  ),
                ],
                [worksheetCode(spec)],
              ),
            ],
          ),
        ],
      ),
    ],
  )
}

const focusPillTone = (
  ready: ReadySheet,
  index: number,
  isCurrent: boolean,
): string => {
  if (isCurrent) {
    return 'border-accent bg-accent font-semibold text-on-accent'
  }
  if (ready.marking === 'Marked') {
    return Check.Verdict.match<string>(verdictOf(ready, index), {
      Correct: () => 'border-good-edge bg-good-soft text-good font-medium',
      Almost: () => 'border-warn-edge bg-warn-soft text-warn font-medium',
      Invalid: () => 'border-bad-edge bg-bad-soft text-bad font-medium',
      Incorrect: () => 'border-bad-edge bg-bad-soft text-bad font-medium',
      Empty: () => 'border-line bg-surface text-muted hover:border-accent',
    })
  }
  if (isQuestionAnswered(ready, index)) {
    return 'border-accent/40 bg-accent-soft font-medium text-accent hover:border-accent'
  }
  return 'border-line bg-surface text-muted hover:border-accent hover:text-ink'
}

const focusDeckView = (
  model: Model,
  ready: ReadySheet,
  h: HtmlBuilder<Message>,
): Html => {
  const index = clampFocusIndex(ready, model.focusQuestion)
  const total = ready.problems.length

  return Option.match(Array.get(ready.problems, index), {
    onNone: () => h.empty,
    onSome: problem => {
      const parts = Option.getOrElse(
        Array.get(ready.responses, index),
        (): ReadonlyArray<string> => [],
      )
      const verdict = verdictOf(ready, index)
      const entry = answerEntryView(problem, index, parts, false, true, h)
      const body = problemBodyView(problem, h.empty, entry, false, true, h)
      const isFirst = index === 0
      const isLast = index === total - 1

      return h.div(
        [h.Class('flex flex-col gap-5 print:hidden')],
        [
          h.div(
            [
              h.Class(
                'flex flex-col gap-3 rounded-xl border border-line bg-surface p-4',
              ),
            ],
            [
              h.div(
                [h.Class('flex items-center justify-between gap-3')],
                [
                  h.span(
                    [
                      h.Class(
                        'font-display text-sm font-semibold text-ink tabular-nums',
                      ),
                    ],
                    [`Question ${index + 1} of ${total}`],
                  ),
                  h.span(
                    [h.Class('font-mono text-xs text-muted tabular-nums')],
                    [`${answeredCount(ready)} of ${total} answered`],
                  ),
                ],
              ),
              h.div(
                [
                  h.Role('navigation'),
                  h.AriaLabel('Question navigator'),
                  h.Class('flex flex-wrap gap-1.5'),
                ],
                ready.problems.map((navProblem, questionIndex) =>
                  h.keyed('button')(Problem.questionText(navProblem), [
                    h.Type('button'),
                    h.AriaLabel(`Question ${questionIndex + 1}`),
                    h.AriaCurrent(questionIndex === index ? 'step' : 'false'),
                    h.OnClick(
                      Message.SelectedFocusQuestion({
                        question: questionIndex,
                      }),
                    ),
                    h.Class(
                      `flex size-9 items-center justify-center rounded-lg border font-mono text-xs tabular-nums transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${focusPillTone(ready, questionIndex, questionIndex === index)}`,
                    ),
                  ], [`${questionIndex + 1}`]),
                ),
              ),
            ],
          ),
          h.div(
            [
              h.Class(
                `flex min-h-[260px] flex-col justify-between gap-8 rounded-2xl border p-7 transition-colors duration-150 sm:p-10 ${questionTone(ready.marking, verdict)}`,
              ),
            ],
            [
              h.div(
                [h.Class('flex flex-col gap-5')],
                [
                  h.span(
                    [
                      h.Class(
                        'font-mono text-xs font-medium text-muted tabular-nums',
                      ),
                    ],
                    [`Question ${index + 1}`],
                  ),
                  body,
                  model.inlineLatex === 'Shown'
                    ? inlineLatexView(problem, '', h)
                    : h.empty,
                  ready.marking === 'Marked'
                    ? feedbackView(verdict, problem.answer, '', h)
                    : h.empty,
                ],
              ),
              h.div(
                [
                  h.Class(
                    'flex items-center justify-between gap-3 border-t border-line pt-5',
                  ),
                ],
                [
                  h.button(
                    [
                      h.Type('button'),
                      h.Disabled(isFirst),
                      h.OnClick(
                        Message.SelectedFocusQuestion({ question: index - 1 }),
                      ),
                      h.Class(
                        `${SECONDARY_BUTTON} ${isFirst ? 'opacity-45 cursor-not-allowed' : ''}`,
                      ),
                    ],
                    [iconView('chevronLeft', h), 'Previous'],
                  ),
                  isLast
                    ? h.button(
                        [
                          h.Type('button'),
                          h.OnClick(Message.ClickedCheckAnswers()),
                          h.Class(PRIMARY_BUTTON),
                        ],
                        ['Check answers'],
                      )
                    : h.button(
                        [
                          h.Type('button'),
                          h.OnClick(
                            Message.SelectedFocusQuestion({
                              question: index + 1,
                            }),
                          ),
                          h.Class(PRIMARY_BUTTON),
                        ],
                        ['Next question', iconView('chevronRight', h)],
                      ),
                ],
              ),
            ],
          ),
        ],
      )
    },
  })
}

/** One question in the answer key. A table question shows its table with the
 *  answer in the missing cell; a word problem shows its answer beneath its
 *  words; anything else shows its answer after the question. */
const answerKeyItemView = (
  problem: Problem.Problem,
  question: number,
  h: HtmlBuilder<Message>,
): Html => {
  const answerTokens = Problem.answerTokens(problem.answer)
  const number = h.span(
    [h.Class('w-7 shrink-0 font-mono text-xs text-muted tabular-nums')],
    [`${question + 1}.`],
  )
  return Option.match(
    Array.findFirst(problem.tokens, Problem.Token.guards.Table),
    {
      onSome: ({ rows }) =>
        h.keyed('li')(
          Problem.questionText(problem),
          [h.Class('flex items-baseline gap-2.5 break-inside-avoid')],
          [
            number,
            h.div(
              [h.Class('flex flex-col gap-2')],
              [
                h.p(
                  [h.Class('text-sm leading-snug text-muted')],
                  proseView(wordsOf(problem.tokens), h),
                ),
                tableView(
                  rows,
                  h.span(
                    [h.Class('font-semibold text-ink')],
                    tokensView(answerTokens, h),
                  ),
                  h,
                ),
              ],
            ),
          ],
        ),
      onNone: () =>
        Problem.isProse(problem.tokens)
          ? h.keyed('li')(
              Problem.questionText(problem),
              [h.Class('flex items-baseline gap-2.5 break-inside-avoid')],
              [
                number,
                h.div(
                  [h.Class('flex flex-col gap-1')],
                  [
                    h.p(
                      [h.Class('text-sm leading-snug text-muted')],
                      proseView(problem.tokens, h),
                    ),
                    h.p(
                      [
                        h.Class(
                          'font-math text-lg font-medium text-ink tabular-nums',
                        ),
                      ],
                      proseView([Problem.text('Answer:'), ...answerTokens], h),
                    ),
                  ],
                ),
              ],
            )
          : h.keyed('li')(
              Problem.questionText(problem),
              [
                h.Class(
                  'flex min-h-11 break-inside-avoid items-center gap-2.5 font-math text-lg font-medium text-ink tabular-nums',
                ),
              ],
              [
                number,
                ...Problem.withAnswer(
                  problem.tokens,
                  token => tokenView(token, h),
                  h.span([h.Class('font-math text-muted')], ['=']),
                  tokensView(answerTokens, h),
                ),
              ],
            ),
    },
  )
}

const answerKeyView = (
  model: Model,
  topic: Topic,
  ready: ReadySheet,
  h: HtmlBuilder<Message>,
): Html => {
  const isPreview = model.viewMode === 'PrintPreview'
  const showOnScreen = isPreview
    ? model.printedKey === 'Included'
    : model.answerKey === 'Shown'
  const onScreen = showOnScreen ? 'block' : 'hidden'
  const onPaper =
    model.printedKey === 'Included'
      ? 'print:block print:break-before-page'
      : 'print:hidden'

  const sheetSurface = isPreview
    ? 'print-sheet rounded-md border border-line px-7 py-8 shadow-lg sm:px-11 sm:py-10 print:rounded-none print:border-0 print:p-0 print:shadow-none'
    : 'rounded-xl border border-line bg-surface p-6 print:rounded-none print:border-0 print:bg-white print:p-0'

  const keyCols = isPreview
    ? 'mt-5 grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2 print:grid-cols-2'
    : 'mt-5 grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-x-8 gap-y-3 print:grid-cols-2'

  return h.section(
    [
      h.AriaLabel('Answer key'),
      h.Class(`${onScreen} ${onPaper} ${sheetSurface}`),
    ],
    [
      h.div(
        [
          h.Class(
            'flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-ink pb-3',
          ),
        ],
        [
          h.h2(
            [
              h.Class(
                'font-display text-xl font-semibold tracking-tight text-ink',
              ),
            ],
            [`Answer key: ${topic.title}, level ${ready.spec.level}`],
          ),
          h.span(
            [h.Class('font-mono text-xs text-muted tabular-nums')],
            [worksheetCode(ready.spec)],
          ),
        ],
      ),
      h.ol(
        [h.Class(keyCols)],
        ready.problems.map((problem, question) =>
          answerKeyItemView(problem, question, h),
        ),
      ),
      h.p(
        [
          h.Class(
            'mt-6 border-t border-line pt-3 text-right font-mono text-xs text-muted tabular-nums',
          ),
        ],
        [worksheetCode(ready.spec)],
      ),
    ],
  )
}

const pageView = (children: ReadonlyArray<Html>, h: HtmlBuilder<Message>) =>
  h.div(
    [
      h.Class(
        'mx-auto flex max-w-[1320px] flex-col gap-6 px-4 py-7 sm:px-8 sm:py-8 print:max-w-none print:gap-0 print:p-0',
      ),
    ],
    children,
  )

const statusView = (
  title: string,
  detail: string,
  h: HtmlBuilder<Message>,
): Html =>
  pageView(
    [
      h.h1([h.Class('font-display text-[34px] font-semibold')], [title]),
      h.p([h.Class('text-muted')], [detail]),
      h.a(
        [
          h.Href(libraryRouter()),
          h.Class('font-medium text-accent hover:underline'),
        ],
        ['Back to all topics'],
      ),
    ],
    h,
  )

const preparingView = (h: HtmlBuilder<Message>): Html =>
  pageView(
    [
      h.p(
        [h.Class('text-muted'), h.AriaLive('polite')],
        ['Preparing questions…'],
      ),
    ],
    h,
  )

const printPreviewBannerView = (h: HtmlBuilder<Message>): Html =>
  h.div(
    [
      h.Class(
        'mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 print:hidden',
      ),
    ],
    [
      h.div(
        [h.Class('flex items-center gap-2.5 text-sm text-ink')],
        [
          iconView('preview', h),
          h.span([h.Class('font-semibold')], ['Print layout preview']),
          h.span([h.AriaHidden(true), h.Class('text-muted')], ['·']),
          h.span(
            [h.Class('text-muted')],
            ['Adjust columns, work space, or header on the right'],
          ),
        ],
      ),
      h.button(
        [
          h.Type('button'),
          h.OnClick(Message.ClickedTogglePrintPreview()),
          h.Class(
            'text-sm font-semibold text-accent hover:underline cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
          ),
        ],
        ['Back to interactive'],
      ),
    ],
  )

const latexStudioView = (
  model: Model,
  topic: Topic,
  ready: ReadySheet,
  description: string,
  h: HtmlBuilder<Message>,
): Html => {
  const texDocument = Latex.worksheetDocument({
    topic,
    spec: ready.spec,
    description,
    problems: ready.problems,
    columns: model.printColumns,
    spacing: model.printSpacing,
    includeStudentHeader: model.studentHeader === 'Shown',
    includeAnswerKey: model.printedKey === 'Included',
  })
  const snippets = Latex.questionsListLatex(
    ready.problems,
    model.latexAnswers === 'Included',
  )
  const isDocument = model.latexFormat === 'Document'
  const source = isDocument ? texDocument : snippets
  const filename = `${ready.spec.topicId}-level-${ready.spec.level}-${ready.spec.seed}.tex`
  const copyLabel =
    model.latexCopy === 'Copied'
      ? 'LaTeX copied'
      : model.latexCopy === 'Failed'
        ? 'Copy failed'
        : 'Copy LaTeX'

  return h.section(
    [
      h.AriaLabel('LaTeX source'),
      h.Class(
        'flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 sm:p-6 print:hidden',
      ),
    ],
    [
      h.div(
        [
          h.Class(
            'flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4',
          ),
        ],
        [
          h.div(
            [h.Class('flex flex-wrap items-center gap-3')],
            [
              h.div(
                [
                  h.Role('group'),
                  h.AriaLabel('LaTeX output format'),
                  h.Class('inline-flex gap-1 rounded-[10px] bg-ground p-1'),
                ],
                [
                  segmentedButton(
                    'latex-document',
                    'Full document (.tex)',
                    isDocument,
                    Message.SelectedLatexFormat({ format: 'Document' }),
                    h,
                  ),
                  segmentedButton(
                    'latex-snippets',
                    'Questions only',
                    !isDocument,
                    Message.SelectedLatexFormat({ format: 'Snippets' }),
                    h,
                  ),
                ],
              ),
              !isDocument
                ? h.label(
                    [
                      h.Class(
                        'inline-flex min-h-9 cursor-pointer items-center gap-2 text-xs font-medium text-ink',
                      ),
                    ],
                    [
                      h.input([
                        h.Type('checkbox'),
                        h.Checked(model.latexAnswers === 'Included'),
                        h.OnClick(Message.ClickedToggleLatexAnswers()),
                        h.Class('size-4 accent-accent'),
                      ]),
                      'Include answers',
                    ],
                  )
                : h.empty,
            ],
          ),
          h.div(
            [h.Class('flex flex-wrap items-center gap-2')],
            [
              h.button(
                [
                  h.Type('button'),
                  h.OnClick(Message.ClickedCopyLatex({ source })),
                  h.Class(
                    `inline-flex h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-4 text-sm font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${model.latexCopy === 'Copied' ? 'border-good-edge bg-good-soft text-good' : 'border-edge bg-surface text-ink hover:border-accent hover:text-accent'}`,
                  ),
                ],
                [
                  iconView(model.latexCopy === 'Copied' ? 'check' : 'code', h),
                  copyLabel,
                ],
              ),
              h.a(
                [
                  h.Href(
                    `data:application/x-tex;charset=utf-8,${encodeURIComponent(texDocument)}`,
                  ),
                  h.Attribute('download', filename),
                  h.Class(PRIMARY_BUTTON),
                ],
                [iconView('download', h), 'Download .tex'],
              ),
            ],
          ),
        ],
      ),
      h.pre(
        [
          h.Class(
            'max-h-[620px] overflow-auto rounded-xl border border-line bg-paper p-4 font-mono text-[13px] leading-relaxed text-ink select-all',
          ),
        ],
        [h.code([], [source])],
      ),
      h.p(
        [h.Class('text-xs leading-relaxed text-muted')],
        [
          isDocument
            ? 'Ready to compile with pdflatex, XeLaTeX, or Overleaf (amsmath, amssymb, enumitem). Print layout controls on the right update columns, spacing, header, and answer key live.'
            : 'Numbered LaTeX math expressions ready to paste into exams, slides, or Markdown.',
        ],
      ),
    ],
  )
}

const readyView = (
  model: Model,
  topic: Topic,
  ready: ReadySheet,
  h: HtmlBuilder<Message>,
): Html => {
  const shortBy = ready.spec.count - ready.problems.length
  const isPreview = model.viewMode === 'PrintPreview'
  const isFocus = model.viewMode === 'Focus'
  const isLatex = model.viewMode === 'Latex'
  const description = pipe(
    Catalog.findLevel(topic, ready.spec.level),
    Option.match({ onNone: () => '', onSome: level => level.description }),
  )

  const sheetBody = (isPaper: boolean, extraClass: string): Html =>
    h.div(
      [
        h.Class(
          isPaper
            ? `print-sheet rounded-md border border-line px-7 py-8 shadow-lg sm:px-11 sm:py-10 print:rounded-none print:border-0 print:p-0 print:shadow-none ${extraClass}`
            : extraClass,
        ),
      ],
      [
        isPreview
          ? paperHeaderView(
              model,
              topic,
              ready.spec,
              ready.problems.length,
              description,
              h,
            )
          : h.empty,
        h.ol(
          [h.Class(columnClasses(model.printColumns, isPaper))],
          ready.problems.map((problem, question) =>
            questionView(model, ready, problem, question, isPaper, h),
          ),
        ),
        h.p(
          [
            h.Class(
              isPaper
                ? 'mt-6 border-t border-line pt-3 text-right font-mono text-xs text-muted tabular-nums'
                : 'mt-6 hidden border-t border-line pt-3 text-right font-mono text-xs text-muted tabular-nums print:block',
            ),
          ],
          [worksheetCode(ready.spec)],
        ),
      ],
    )

  const primaryWorkspace = isPreview
    ? h.div(
        [
          h.Class(
            'drafting-mat rounded-2xl border border-line p-4 sm:p-7 print:rounded-none print:border-0 print:p-0',
          ),
        ],
        [
          printPreviewBannerView(h),
          sheetBody(true, ''),
          model.printedKey === 'Included'
            ? h.div(
                [h.Class('mt-7 flex flex-col gap-3 print:mt-0')],
                [
                  h.p(
                    [
                      h.Class(
                        'font-mono text-xs font-medium text-muted print:hidden',
                      ),
                    ],
                    ['Page break · Answer key'],
                  ),
                  answerKeyView(model, topic, ready, h),
                ],
              )
            : h.empty,
        ],
      )
    : isFocus
      ? h.div(
          [],
          [focusDeckView(model, ready, h), sheetBody(true, 'hidden print:block')],
        )
      : isLatex
        ? h.div(
            [],
            [
              latexStudioView(model, topic, ready, description, h),
              sheetBody(true, 'hidden print:block'),
            ],
          )
        : sheetBody(false, '')

  return pageView(
    [
      headingView(
        model,
        topic,
        ready.spec,
        ready.problems.length,
        description,
        h,
      ),
      shortBy > 0
        ? h.p(
            [
              h.Class(
                'rounded-xl border border-warn-edge bg-warn-soft px-4 py-3 text-sm text-warn print:hidden',
              ),
            ],
            [
              `This level only has ${ready.problems.length} different questions, so the sheet is ${shortBy} short.`,
            ],
          )
        : h.empty,
      h.div(
        [h.Class('flex flex-wrap items-start gap-6 print:block')],
        [
          h.div([h.Class('min-w-0 flex-[999_1_580px]')], [primaryWorkspace]),
          resultsView(model, ready, h),
        ],
      ),
      isPreview ? h.empty : answerKeyView(model, topic, ready, h),
    ],
    h,
  )
}

export const view = Submodel.defineView<Model, Message>((model, h): Html =>
  Sheet.match<Html>(model.sheet, {
    Idle: () => preparingView(h),
    AwaitingSeed: () => preparingView(h),
    Generating: () => preparingView(h),
    UnknownTopic: ({ topicId }) =>
      statusView(
        'Topic not found',
        `There is no topic called “${topicId}”.`,
        h,
      ),
    Ready: ready =>
      Option.match(Catalog.findTopic(ready.spec.topicId), {
        onNone: () =>
          statusView(
            'Topic not found',
            `There is no topic called “${ready.spec.topicId}”.`,
            h,
          ),
        onSome: topic => readyView(model, topic, ready, h),
      }),
  }),
)

export const title = (model: Model): Option.Option<string> =>
  Sheet.match(model.sheet, {
    Idle: () => Option.none(),
    UnknownTopic: () => Option.none(),
    AwaitingSeed: ({ topicId }) =>
      Option.map(Catalog.findTopic(topicId), topic => topic.title),
    Generating: ({ spec }) =>
      Option.map(Catalog.findTopic(spec.topicId), topic => topic.title),
    Ready: ({ spec }) =>
      Option.map(Catalog.findTopic(spec.topicId), topic => topic.title),
  })
