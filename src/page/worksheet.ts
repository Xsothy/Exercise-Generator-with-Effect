import { Array, Effect, Option, Random, Schema, String, pipe } from 'effect'
import { Command, Dom, Submodel, Update } from 'foldkit'
import type { Html, HtmlBuilder } from 'foldkit/html'
import { defineMessageUnion } from 'foldkit/message'
import { pushUrl, replaceUrl } from 'foldkit/navigation'
import { defineTaggedUnion } from 'foldkit/schema'
import { modifyFields } from 'foldkit/struct'

import {
  Catalog,
  Check,
  Difficulty,
  Entry,
  Guides,
  Latex,
  Problem,
  SheetLayout,
  Solutions,
  type Topic,
} from '../core'
import {
  AppRoute,
  type MixedWorksheetRoute,
  type WorksheetRoute,
  libraryRouter,
  mixedWorksheetRouter,
  worksheetRouter,
} from '../route'
import {
  blankView,
  iconView,
  notationView,
  proseView,
  stackedView,
  tableView,
  tokenView,
  tokensView,
} from '../view/math'
import { STRAND_VISUALS } from '../view/strand-art'
import { strandArtTransitionClass } from '../view/transitions'

// MODEL

const Marking = Schema.Literals(['Unmarked', 'Marked'])
type Marking = typeof Marking.Type

const AnswerKey = Schema.Literals(['Hidden', 'Shown'])
const PrintedKey = Schema.Literals(['Included', 'Excluded'])

const WorkedSteps = Schema.Literals(['Hidden', 'Shown'])
type WorkedSteps = typeof WorkedSteps.Type

const ExerciseGuide = Schema.Literals(['Hidden', 'Shown'])
type ExerciseGuide = typeof ExerciseGuide.Type

const MoreTools = Schema.Literals(['Hidden', 'Shown'])
type MoreTools = typeof MoreTools.Type

const PrintColumns = SheetLayout.SheetColumns
type PrintColumns = SheetLayout.SheetColumns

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
  InvalidMix: {},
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
  AwaitingMixedSeed: {
    items: Schema.Array(Catalog.MixedItem),
  },
  GeneratingMixed: {
    spec: Catalog.MixedWorksheetSpec,
  },
  ReadyMixed: {
    spec: Catalog.MixedWorksheetSpec,
    mixedProblems: Schema.Array(Catalog.MixedProblem),
    responses: Schema.Array(Schema.Array(Schema.String)),
    marking: Marking,
  },
})
export type Sheet = typeof Sheet.Type
type ReadySheet = typeof Sheet.Ready.Type
type ReadyMixedSheet = typeof Sheet.ReadyMixed.Type

export const Model = Schema.Struct({
  sheet: Sheet,
  answerKey: AnswerKey,
  printedKey: PrintedKey,
  workedSteps: WorkedSteps.pipe(
    Schema.withConstructorDefault(Effect.succeed<WorkedSteps>('Hidden')),
  ),
  exerciseGuide: ExerciseGuide.pipe(
    Schema.withConstructorDefault(Effect.succeed<ExerciseGuide>('Hidden')),
  ),
  moreTools: MoreTools.pipe(
    Schema.withConstructorDefault(Effect.succeed<MoreTools>('Hidden')),
  ),
  printColumns: PrintColumns.pipe(
    Schema.withConstructorDefault(Effect.succeed<PrintColumns>('Auto')),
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
  workedSteps: 'Hidden',
  exerciseGuide: 'Hidden',
  moreTools: 'Hidden',
  printColumns: 'Auto',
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
  ChangedMixedRoute: { route: AppRoute.MixedWorksheet },
  CompletedGenerateSeed: { seed: Schema.String },
  CompletedReplaceWorksheetUrl: {},
  CompletedPushWorksheetUrl: {},
  CompletedGenerateWorksheet: {
    spec: Catalog.WorksheetSpec,
    problems: Schema.Array(Problem.Problem),
  },
  CompletedGenerateMixedWorksheet: {
    spec: Catalog.MixedWorksheetSpec,
    mixedProblems: Schema.Array(Catalog.MixedProblem),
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
  ClickedToggleGuide: {},
  ClickedToggleMoreTools: {},
  ClickedToggleAnswerKey: {},
  ClickedToggleWorkedSteps: {},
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

// OUT MESSAGE

export const OutMessage = defineMessageUnion({
  CheckedWorksheet: {
    topicId: Schema.String,
    topicTitle: Schema.String,
    level: Schema.Number,
    seed: Schema.String,
    correct: Schema.Number,
    total: Schema.Number,
  },
})
export type OutMessage = typeof OutMessage.Type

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

export const GenerateMixedWorksheet = Command.define('GenerateMixedWorksheet', {
  args: { spec: Catalog.MixedWorksheetSpec },
  messages: [Message.CompletedGenerateMixedWorksheet],
  execute: ({ spec }) =>
    Catalog.generateMixedWorksheet(spec).pipe(
      Effect.map(mixedProblems =>
        Message.CompletedGenerateMixedWorksheet({ spec, mixedProblems }),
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
export type UpdateReturnWithOut = Update.ReturnWithOutMessage<
  Model,
  Message,
  OutMessage
>

const specUrl = (spec: Catalog.WorksheetSpec): string =>
  worksheetRouter({
    topicId: spec.topicId,
    level: spec.level,
    count: Option.some(spec.count),
    seed: Option.some(spec.seed),
  })

const mixedSpecUrl = (spec: Catalog.MixedWorksheetSpec): string =>
  mixedWorksheetRouter({
    items: Option.some(Catalog.encodeMixedItems(spec.items)),
    seed: Option.some(spec.seed),
  })

const setSheet = (model: Model, sheet: Sheet): Model =>
  modifyFields(model, { sheet: () => sheet })

const isShowing = (sheet: Sheet, spec: Catalog.WorksheetSpec): boolean =>
  Sheet.match<boolean>(sheet, {
    Idle: () => false,
    UnknownTopic: () => false,
    InvalidMix: () => false,
    AwaitingSeed: () => false,
    AwaitingMixedSeed: () => false,
    GeneratingMixed: () => false,
    ReadyMixed: () => false,
    Generating: generating => specUrl(generating.spec) === specUrl(spec),
    Ready: ready => specUrl(ready.spec) === specUrl(spec),
  })

const isShowingMixed = (
  sheet: Sheet,
  spec: Catalog.MixedWorksheetSpec,
): boolean =>
  Sheet.match<boolean>(sheet, {
    Idle: () => false,
    UnknownTopic: () => false,
    InvalidMix: () => false,
    AwaitingSeed: () => false,
    Generating: () => false,
    Ready: () => false,
    AwaitingMixedSeed: () => false,
    GeneratingMixed: generating =>
      mixedSpecUrl(generating.spec) === mixedSpecUrl(spec),
    ReadyMixed: ready => mixedSpecUrl(ready.spec) === mixedSpecUrl(spec),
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

const enterMixed = (model: Model, route: MixedWorksheetRoute): UpdateReturn => {
  const items = Option.match(route.items, {
    onNone: (): ReadonlyArray<Catalog.MixedItem> => [],
    onSome: Catalog.decodeMixedItems,
  })
  if (items.length === 0) {
    return { model: setSheet(model, Sheet.InvalidMix()) }
  }
  const maybeSeed = pipe(
    route.seed,
    Option.map(Catalog.sanitizeSeed),
    Option.filter(String.isNonEmpty),
  )
  return Option.match(maybeSeed, {
    onNone: (): UpdateReturn => ({
      model: setSheet(model, Sheet.AwaitingMixedSeed({ items })),
      commands: [GenerateSeed()],
    }),
    onSome: (seed): UpdateReturn => {
      const spec = { items, seed }
      if (isShowingMixed(model.sheet, spec)) {
        return { model }
      }
      return {
        model: setSheet(model, Sheet.GeneratingMixed({ spec })),
        commands: [GenerateMixedWorksheet({ spec })],
      }
    },
  })
}

export const init = (route: WorksheetRoute): UpdateReturn =>
  enter(initialModel, route)

export const initMixed = (route: MixedWorksheetRoute): UpdateReturn =>
  enterMixed(initialModel, route)

type ReadyState = Readonly<{
  problems: ReadonlyArray<Problem.Problem>
  responses: ReadonlyArray<ReadonlyArray<string>>
  marking: Marking
}>

const toReadyState = (sheet: Sheet): Option.Option<ReadyState> =>
  Sheet.match<Option.Option<ReadyState>>(sheet, {
    Idle: () => Option.none(),
    UnknownTopic: () => Option.none(),
    InvalidMix: () => Option.none(),
    AwaitingSeed: () => Option.none(),
    Generating: () => Option.none(),
    AwaitingMixedSeed: () => Option.none(),
    GeneratingMixed: () => Option.none(),
    Ready: ready =>
      Option.some({
        problems: ready.problems,
        responses: ready.responses,
        marking: ready.marking,
      }),
    ReadyMixed: ready =>
      Option.some({
        problems: Array.map(ready.mixedProblems, item => item.problem),
        responses: ready.responses,
        marking: ready.marking,
      }),
  })

const modifyReadyState = (
  model: Model,
  modify: (
    ready: ReadyState,
  ) => Readonly<{
    responses: ReadonlyArray<ReadonlyArray<string>>
    marking: Marking
  }>,
): Model =>
  Sheet.match<Model>(model.sheet, {
    Idle: () => model,
    UnknownTopic: () => model,
    InvalidMix: () => model,
    AwaitingSeed: () => model,
    Generating: () => model,
    AwaitingMixedSeed: () => model,
    GeneratingMixed: () => model,
    Ready: ready => {
      const next = modify({
        problems: ready.problems,
        responses: ready.responses,
        marking: ready.marking,
      })
      return setSheet(
        model,
        modifyFields(ready, {
          responses: () => next.responses,
          marking: () => next.marking,
        }),
      )
    },
    ReadyMixed: ready => {
      const next = modify({
        problems: Array.map(ready.mixedProblems, item => item.problem),
        responses: ready.responses,
        marking: ready.marking,
      })
      return setSheet(
        model,
        modifyFields(ready, {
          responses: () => next.responses,
          marking: () => next.marking,
        }),
      )
    },
  })

const modifyAt = <A>(
  items: ReadonlyArray<A>,
  position: number,
  modify: (item: A) => A,
): ReadonlyArray<A> =>
  Array.map(items, (item, index) => (index === position ? modify(item) : item))

const setPart = (
  ready: ReadyState,
  question: number,
  part: number,
  value: string,
): Readonly<{
  responses: ReadonlyArray<ReadonlyArray<string>>
  marking: Marking
}> => ({
  marking: 'Unmarked',
  responses: modifyAt(ready.responses, question, parts =>
    modifyAt(parts, part, () => value),
  ),
})

const maskedValue = (
  problems: ReadonlyArray<Problem.Problem>,
  question: number,
  part: number,
  value: string,
): string =>
  pipe(
    Array.get(problems, question),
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
  problems: ReadonlyArray<Problem.Problem>,
  question: number,
): Option.Option<string> =>
  pipe(
    Array.get(problems, question),
    Option.flatMap(problem =>
      pipe(
        Entry.fields(problem),
        Array.findFirstIndex(isTextField),
        Option.map(index => answerBoxId(question, index)),
      ),
    ),
  )

const nextTextBoxInSameQuestion = (
  problems: ReadonlyArray<Problem.Problem>,
  question: number,
  part: number,
): Option.Option<string> =>
  pipe(
    Array.get(problems, question),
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
  problems: ReadonlyArray<Problem.Problem>,
  question: number,
  part: number,
): Option.Option<string> =>
  pipe(
    problems,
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

const clampFocusIndex = (
  problems: ReadonlyArray<Problem.Problem>,
  index: number,
): number => {
  if (problems.length === 0) {
    return 0
  }
  return Math.max(0, Math.min(problems.length - 1, index))
}

const seedTarget = (
  sheet: Sheet,
): Option.Option<
  Readonly<{ urlFor: (seed: string) => string; isFirst: boolean }>
> =>
  Sheet.match(sheet, {
    Idle: () => Option.none(),
    UnknownTopic: () => Option.none(),
    InvalidMix: () => Option.none(),
    AwaitingSeed: ({ topicId, level, count }) =>
      Option.some({
        urlFor: (seed: string) => specUrl({ topicId, level, count, seed }),
        isFirst: true,
      }),
    Generating: ({ spec }) =>
      Option.some({
        urlFor: (seed: string) =>
          specUrl({
            topicId: spec.topicId,
            level: spec.level,
            count: spec.count,
            seed,
          }),
        isFirst: false,
      }),
    Ready: ({ spec }) =>
      Option.some({
        urlFor: (seed: string) =>
          specUrl({
            topicId: spec.topicId,
            level: spec.level,
            count: spec.count,
            seed,
          }),
        isFirst: false,
      }),
    AwaitingMixedSeed: ({ items }) =>
      Option.some({
        urlFor: (seed: string) => mixedSpecUrl({ items, seed }),
        isFirst: true,
      }),
    GeneratingMixed: ({ spec }) =>
      Option.some({
        urlFor: (seed: string) => mixedSpecUrl({ items: spec.items, seed }),
        isFirst: false,
      }),
    ReadyMixed: ({ spec }) =>
      Option.some({
        urlFor: (seed: string) => mixedSpecUrl({ items: spec.items, seed }),
        isFirst: false,
      }),
  })

const verdictOf = (ready: ReadyState, question: number): Check.Verdict =>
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

const checkedOutMessage = (sheet: Sheet): OutMessage | undefined => {
  if (sheet._tag !== 'Ready') {
    return undefined
  }
  const readyState: ReadyState = {
    problems: sheet.problems,
    responses: sheet.responses,
    marking: 'Marked',
  }
  if (answeredCount(readyState) === 0 || sheet.problems.length === 0) {
    return undefined
  }
  const tally = tallyOf(readyState)
  const topicTitle = Option.match(Catalog.findTopic(sheet.spec.topicId), {
    onNone: () => sheet.spec.topicId,
    onSome: topic => topic.title,
  })
  return OutMessage.CheckedWorksheet({
    topicId: sheet.spec.topicId,
    topicTitle,
    level: sheet.spec.level,
    seed: sheet.spec.seed,
    correct: tally.correct,
    total: sheet.problems.length,
  })
}

export const update = (model: Model, message: Message): UpdateReturnWithOut =>
  Message.match<UpdateReturnWithOut>(message, {
    ChangedRoute: ({ route }) => enter(model, route),

    ChangedMixedRoute: ({ route }) => enterMixed(model, route),

    CompletedGenerateSeed: ({ seed }) =>
      Option.match(seedTarget(model.sheet), {
        onNone: (): UpdateReturn => ({ model }),
        onSome: ({ urlFor, isFirst }): UpdateReturn => {
          const url = urlFor(seed)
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

    CompletedGenerateMixedWorksheet: ({ spec, mixedProblems }) => {
      if (!isShowingMixed(model.sheet, spec)) {
        return { model }
      }
      return {
        model: modifyFields(model, {
          focusQuestion: () => 0,
          sheet: () =>
            Sheet.ReadyMixed({
              spec,
              mixedProblems,
              responses: Array.map(mixedProblems, ({ problem }) =>
                Entry.emptyResponse(problem),
              ),
              marking: 'Unmarked',
            }),
        }),
      }
    },

    UpdatedAnswer: ({ question, part, value }) => ({
      model: modifyReadyState(model, ready =>
        setPart(
          ready,
          question,
          part,
          maskedValue(ready.problems, question, part, value),
        ),
      ),
    }),

    SelectedChoice: ({ question, part, value }) => ({
      model: modifyReadyState(model, ready => {
        const isSelected = pipe(
          Array.get(ready.responses, question),
          Option.flatMap(parts => Array.get(parts, part)),
          Option.exists(current => current === value),
        )
        return setPart(ready, question, part, isSelected ? '' : value)
      }),
    }),

    PressedEnterInAnswer: ({ question, part }) =>
      Option.match(toReadyState(model.sheet), {
        onNone: (): UpdateReturnWithOut => ({ model }),
        onSome: ready => {
          if (model.viewMode === 'Focus') {
            return Option.match(
              nextTextBoxInSameQuestion(ready.problems, question, part),
              {
                onSome: (id): UpdateReturnWithOut => ({
                  model,
                  commands: [FocusAnswer({ selector: `#${id}` })],
                }),
                onNone: (): UpdateReturnWithOut => {
                  if (question + 1 < ready.problems.length) {
                    const nextIndex = question + 1
                    const nextModel = modifyFields(model, {
                      focusQuestion: () => nextIndex,
                    })
                    return Option.match(
                      firstTextBoxIn(ready.problems, nextIndex),
                      {
                        onNone: (): UpdateReturnWithOut => ({
                          model: nextModel,
                        }),
                        onSome: (id): UpdateReturnWithOut => ({
                          model: nextModel,
                          commands: [FocusAnswer({ selector: `#${id}` })],
                        }),
                      },
                    )
                  }
                  const nextModel = modifyReadyState(model, current => ({
                    responses: current.responses,
                    marking: 'Marked',
                  }))
                  return Update.withOutMessage(
                    { model: nextModel },
                    checkedOutMessage(nextModel.sheet),
                  )
                },
              },
            )
          }

          return Option.match(nextAnswerBox(ready.problems, question, part), {
            onNone: (): UpdateReturnWithOut => {
              const nextModel = modifyReadyState(model, current => ({
                responses: current.responses,
                marking: 'Marked',
              }))
              return Update.withOutMessage(
                { model: nextModel },
                checkedOutMessage(nextModel.sheet),
              )
            },
            onSome: (id): UpdateReturnWithOut => ({
              model,
              commands: [FocusAnswer({ selector: `#${id}` })],
            }),
          })
        },
      }),

    CompletedFocusAnswer: () => ({ model }),

    ClickedCheckAnswers: () => {
      const nextModel = modifyReadyState(model, ready => ({
        responses: ready.responses,
        marking: 'Marked',
      }))
      return Update.withOutMessage(
        { model: nextModel },
        checkedOutMessage(nextModel.sheet),
      )
    },

    ClickedClearAnswers: () => ({
      model: modifyReadyState(model, ready => ({
        marking: 'Unmarked',
        responses: Array.map(ready.problems, Entry.emptyResponse),
      })),
    }),

    ClickedRetryMissed: () =>
      Option.match(toReadyState(model.sheet), {
        onNone: (): UpdateReturn => ({ model }),
        onSome: ready => {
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
            model: modifyFields(
              modifyReadyState(model, () => ({
                marking: 'Unmarked',
                responses: nextResponses,
              })),
              { focusQuestion: () => firstMissed },
            ),
          }
        },
      }),

    ClickedToggleGuide: () => ({
      model: modifyFields(model, {
        exerciseGuide: current => (current === 'Shown' ? 'Hidden' : 'Shown'),
      }),
    }),

    ClickedToggleMoreTools: () => ({
      model: modifyFields(model, {
        moreTools: current => (current === 'Shown' ? 'Hidden' : 'Shown'),
      }),
    }),

    ClickedToggleAnswerKey: () => ({
      model: modifyFields(model, {
        answerKey: answerKey => (answerKey === 'Shown' ? 'Hidden' : 'Shown'),
      }),
    }),

    ClickedToggleWorkedSteps: () => ({
      model: modifyFields(model, {
        workedSteps: current => (current === 'Shown' ? 'Hidden' : 'Shown'),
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
      Option.match(toReadyState(model.sheet), {
        onNone: (): UpdateReturn => ({ model }),
        onSome: ready => ({
          model: modifyFields(model, {
            focusQuestion: () => clampFocusIndex(ready.problems, question),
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

/** Tells the worksheet page that the mixed-worksheet route changed. */
export const informMixedRouteChanged = (
  model: Model,
  route: MixedWorksheetRoute,
) => update(model, Message.ChangedMixedRoute({ route }))

// VIEW

const SECONDARY_BUTTON =
  'inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-edge bg-surface px-4 text-sm font-medium text-ink transition-colors duration-150 hover:border-accent hover:text-accent cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

const PRIMARY_BUTTON =
  'inline-flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-accent px-5 text-sm font-semibold text-on-accent transition-colors duration-150 hover:bg-accent-strong cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

const answeredCount = (ready: ReadyState): number =>
  Array.filter(ready.responses, parts =>
    Array.some(parts, part => part.trim() !== ''),
  ).length

const isQuestionAnswered = (ready: ReadyState, question: number): boolean =>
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

const columnClasses = (
  columns: PrintColumns,
  problems: ReadonlyArray<Problem.Problem>,
  isPaper: boolean,
): string => {
  const resolved = SheetLayout.resolveSheetColumns(columns, problems)
  if (isPaper) {
    if (resolved === 'One') {
      return 'grid grid-cols-1 gap-y-0 print:grid-cols-1'
    }
    if (resolved === 'Three') {
      return 'grid grid-cols-1 gap-x-6 gap-y-0 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3'
    }
    return 'grid grid-cols-1 gap-x-8 gap-y-0 sm:grid-cols-2 print:grid-cols-2'
  }
  if (resolved === 'One') {
    return 'grid grid-cols-1 gap-3.5 print:grid-cols-1 print:gap-y-0'
  }
  if (resolved === 'Three') {
    return 'grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3 print:gap-x-6 print:gap-y-0'
  }
  return 'grid grid-cols-1 gap-3.5 sm:grid-cols-2 print:grid-cols-2 print:gap-x-8 print:gap-y-0'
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
            `inline-flex items-center gap-2.5 font-sans text-ink ${isPaper ? 'pointer-events-none text-base' : 'min-h-11 cursor-pointer pr-2 text-lg print:min-h-0 print:text-base'}`,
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
      Symbol: ({ text }) => {
        const trimmed = text.trim()
        const hasLetters = /[A-Za-z]/.test(trimmed)
        return [
          part,
          h.span(
            [h.Class(hasLetters ? 'font-math text-ink' : 'font-math text-muted')],
            hasLetters ? notationView(trimmed, h) : [trimmed],
          ),
        ]
      },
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
                        `max-w-[72ch] leading-relaxed text-ink text-pretty ${isPaper ? 'text-[15px]' : isFocus ? 'text-xl' : 'text-[17px] print:text-[15px]'}`,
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
        : Problem.isEquation(problem.tokens)
          ? h.div(
              [h.Class(isFocus ? 'flex flex-col gap-5' : 'flex flex-col gap-3')],
              [
                h.div(
                  [
                    h.Class(
                      isFocus
                        ? 'flex flex-wrap items-center gap-x-3.5 gap-y-2 font-math text-[34px] font-medium text-ink sm:text-[42px]'
                        : isPaper
                          ? 'flex flex-wrap items-center gap-x-2 gap-y-1.5 font-math text-[20px] font-medium text-ink'
                          : 'flex flex-wrap items-center gap-x-3 gap-y-1.5 font-math text-[26px] font-medium text-ink print:gap-x-2 print:text-[20px]',
                    ),
                  ],
                  [number, ...tokensView(problem.tokens, h)],
                ),
                h.div(
                  [
                    h.Class(
                      isFocus
                        ? 'font-math text-[28px] font-medium text-ink'
                        : isPaper
                          ? 'ml-8 font-math text-lg font-medium text-ink'
                          : 'ml-9 font-math text-2xl font-medium text-ink print:ml-8 print:text-lg',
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

type SheetEntry = Readonly<{
  problem: Problem.Problem
  topicSource: Option.Option<string>
  key: string
}>

type ActiveSheet = Readonly<{
  title: string
  subtitle: string
  answerKeyTitle: string
  code: string
  filename: string
  problems: ReadonlyArray<Problem.Problem>
  entries: ReadonlyArray<SheetEntry>
  responses: ReadonlyArray<ReadonlyArray<string>>
  marking: Marking
  shortBy: number
  topicSources: ReadonlyArray<Option.Option<string>>
  singleTopic: Option.Option<
    Readonly<{
      topic: Topic
      spec: Catalog.WorksheetSpec
      description: string
    }>
  >
  mixedSummary: ReadonlyArray<string>
  guideTopics: ReadonlyArray<Topic>
}>

const itemKey = (
  problem: Problem.Problem,
  topicSource: Option.Option<string>,
): string =>
  Option.match(topicSource, {
    onNone: () => Problem.questionText(problem),
    onSome: source => `${source}::${Problem.questionText(problem)}`,
  })

const topicGuideCardView = (
  topic: Topic,
  showTopicHeading: boolean,
  h: HtmlBuilder<Message>,
): Html => {
  const guide = Guides.guideForTopic(topic.id)

  return h.keyed('div')(
    `guide-${topic.id}`,
    [
      h.Class(
        'flex flex-col gap-3.5 rounded-xl border border-line bg-surface p-4',
      ),
    ],
    [
      showTopicHeading
        ? h.div(
            [h.Class('flex flex-wrap items-baseline justify-between gap-2')],
            [
              h.h3(
                [h.Class('font-display text-sm font-semibold text-ink')],
                [topic.title],
              ),
              h.span(
                [h.Class('text-[11px] font-medium text-muted')],
                [`${topic.strand} · ${topic.subStrand}`],
              ),
            ],
          )
        : h.empty,
      h.p([h.Class('text-sm leading-relaxed text-ink')], [guide.summary]),
      h.div(
        [
          h.Class(
            'rounded-lg border border-accent/25 bg-accent-soft/65 px-3.5 py-2 font-mono text-xs font-medium text-ink sm:text-[13px]',
          ),
        ],
        [
          h.span(
            [
              h.Class(
                'mr-2 font-sans text-[11px] font-semibold tracking-wide text-accent uppercase',
              ),
            ],
            ['Key rule'],
          ),
          guide.formula,
        ],
      ),
      h.div(
        [h.Class('grid grid-cols-1 gap-4 md:grid-cols-2')],
        [
          h.div(
            [h.Class('flex flex-col gap-2')],
            [
              h.h4(
                [
                  h.Class(
                    'text-xs font-semibold tracking-wide text-muted uppercase',
                  ),
                ],
                ['How to solve'],
              ),
              h.ol(
                [h.Class('flex flex-col gap-1.5 text-xs leading-relaxed text-ink')],
                guide.steps.map((step, index) =>
                  h.keyed('li')(
                    `guide-step-${topic.id}-${step}`,
                    [h.Class('flex items-baseline gap-2')],
                    [
                      h.span(
                        [
                          h.Class(
                            'flex size-4 shrink-0 items-center justify-center rounded-full bg-accent-soft font-mono text-[10px] font-semibold text-accent',
                          ),
                        ],
                        [`${index + 1}`],
                      ),
                      h.span([], [step]),
                    ],
                  ),
                ),
              ),
            ],
          ),
          h.div(
            [h.Class('flex flex-col gap-2')],
            [
              h.h4(
                [
                  h.Class(
                    'text-xs font-semibold tracking-wide text-muted uppercase',
                  ),
                ],
                ['Hints & tricks'],
              ),
              h.ul(
                [h.Class('flex flex-col gap-1.5 text-xs leading-relaxed text-ink')],
                guide.tricks.map(trick =>
                  h.keyed('li')(
                    `guide-trick-${topic.id}-${trick}`,
                    [h.Class('flex items-start gap-2')],
                    [
                      h.span(
                        [h.Class('mt-0.5 shrink-0 font-bold text-accent')],
                        ['•'],
                      ),
                      h.span([], [trick]),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
      h.div(
        [
          h.Class(
            'flex flex-wrap items-baseline gap-x-2 gap-y-1 rounded-lg border border-line bg-paper px-3 py-2 text-xs leading-relaxed text-ink',
          ),
        ],
        [
          h.span([h.Class('font-semibold text-accent')], ['Worked example:']),
          h.span([h.Class('font-medium text-ink')], [guide.example.prompt]),
          h.span([h.Class('text-muted')], ['→']),
          h.span([h.Class('font-mono text-ink')], [guide.example.solution]),
        ],
      ),
    ],
  )
}

const exerciseGuideView = (
  active: ActiveSheet,
  h: HtmlBuilder<Message>,
): Html => {
  const isMultiTopic = active.guideTopics.length > 1
  return h.section(
    [
      h.Role('region'),
      h.AriaLabel('Exercise guide and tricks'),
      h.Class(
        'flex flex-col gap-3 rounded-2xl border border-accent/25 bg-accent-soft/35 p-4 sm:p-5 print:hidden',
      ),
    ],
    [
      h.div(
        [h.Class('flex flex-wrap items-center justify-between gap-2')],
        [
          h.div(
            [h.Class('flex items-center gap-2')],
            [
              h.span([h.Class('text-accent')], [iconView('lightbulb', h)]),
              h.h2(
                [h.Class('font-display text-base font-semibold text-ink')],
                [
                  isMultiTopic
                    ? 'Exercise guides, hints & tricks'
                    : `${active.title} — Guide & tricks`,
                ],
              ),
            ],
          ),
          h.button(
            [
              h.Type('button'),
              h.OnClick(Message.ClickedToggleGuide()),
              h.Class(
                'inline-flex h-8 items-center gap-1 rounded-lg border border-edge bg-surface px-2.5 text-xs font-medium text-muted transition-colors duration-150 hover:border-accent hover:text-ink cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
              ),
            ],
            ['Hide guide'],
          ),
        ],
      ),
      h.div(
        [h.Class('flex flex-col gap-3')],
        active.guideTopics.map(topic =>
          topicGuideCardView(topic, isMultiTopic, h),
        ),
      ),
    ],
  )
}

const workedStepsView = (
  problem: Problem.Problem,
  h: HtmlBuilder<Message>,
): Html => {
  const { steps } = Solutions.explainProblem(problem)
  return h.ol(
    [
      h.Class(
        'mt-1.5 flex flex-col gap-1 border-l-2 border-accent/35 pl-3 text-xs leading-relaxed text-muted print:border-ink/30 print:text-ink/80',
      ),
    ],
    steps.map((step, index) =>
      h.keyed('li')(
        `step-${step}`,
        [h.Class('flex items-baseline gap-1.5')],
        [
          h.span(
            [
              h.Class(
                'shrink-0 font-mono text-[11px] font-medium text-accent print:text-ink',
              ),
            ],
            [`${index + 1}.`],
          ),
          h.span([], [step]),
        ],
      ),
    ),
  )
}

const questionView = (
  model: Model,
  active: ActiveSheet,
  problem: Problem.Problem,
  question: number,
  isPaper: boolean,
  h: HtmlBuilder<Message>,
): Html => {
  const parts = Option.getOrElse(
    Array.get(active.responses, question),
    (): ReadonlyArray<string> => [],
  )
  const topicSource = Option.flatten(Array.get(active.topicSources, question))
  const verdict = verdictOf(active, question)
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
  const spanClass = SheetLayout.shouldSpanFullRow(model.printColumns, problem)
    ? 'col-span-full'
    : ''
  const cardClass = isPaper
    ? `flex break-inside-avoid flex-col gap-2 border-b border-line px-0 ${spaceClass} ${spanClass}`
    : `flex break-inside-avoid flex-col gap-2.5 rounded-xl border px-4 py-4 transition-colors duration-150 print:rounded-none print:border-0 print:border-b print:border-line print:bg-white print:px-0 ${spaceClass} ${spanClass} ${questionTone(active.marking, verdict)}`

  return h.keyed('li')(
    itemKey(problem, topicSource),
    [h.Class(cardClass)],
    [
      Option.match(topicSource, {
        onNone: () => h.empty,
        onSome: source =>
          h.div(
            [
              h.Class(
                isPaper
                  ? 'ml-8 font-mono text-[11px] font-medium text-muted'
                  : 'ml-9 font-mono text-[11px] font-medium text-muted print:ml-8',
              ),
            ],
            [source],
          ),
      }),
      body,
      !isPaper && model.inlineLatex === 'Shown'
        ? inlineLatexView(problem, 'ml-9', h)
        : h.empty,
      !isPaper && active.marking === 'Marked'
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

const tallyOf = (ready: ReadyState): Tally => {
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

const scoreView = (ready: ReadyState, h: HtmlBuilder<Message>): Html => {
  const tally = tallyOf(ready)
  const total = ready.problems.length
  const percent = total > 0 ? Math.round((tally.correct / total) * 100) : 0

  return h.div(
    [h.Class('flex flex-col gap-4'), h.AriaLive('polite')],
    [
      h.div(
        [h.Class('flex flex-col gap-1')],
        [
          h.span([h.Class('text-xs font-semibold text-muted')], ['Score']),
          h.div(
            [h.Class('flex flex-wrap items-baseline gap-x-3 gap-y-1')],
            [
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
              h.span(
                [
                  h.Class(
                    `font-mono text-sm font-semibold tabular-nums ${percent >= 80 ? 'text-good' : 'text-muted'}`,
                  ),
                ],
                [`${tally.correct} of ${total} correct · ${percent}%`],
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
  active: ActiveSheet,
  h: HtmlBuilder<Message>,
): Html => {
  const isPreview = model.viewMode === 'PrintPreview'
  const resolvedColumns = SheetLayout.resolveSheetColumns(
    model.printColumns,
    active.problems,
  )
  const columnHeading =
    model.printColumns === 'Auto'
      ? `Columns · Auto (${SheetLayout.resolvedColumnLabel(resolvedColumns)})`
      : 'Columns'

  return h.div(
    [h.Class('flex flex-col gap-4 border-t border-line pt-4')],
    [
      h.div(
        [h.Class('flex flex-wrap items-center justify-between gap-2')],
        [
          h.h2(
            [h.Class('font-display text-sm font-semibold text-ink')],
            ['Sheet & print layout'],
          ),
          h.span([h.Class('text-xs text-muted')], ['A4 / Letter']),
        ],
      ),
      h.div(
        [h.Class('grid grid-cols-1 gap-4 lg:grid-cols-2')],
        [
          h.div(
            [h.Class('flex flex-col gap-1.5')],
            [
              h.span(
                [
                  h.Id('print-columns-label'),
                  h.Class('text-xs font-medium text-muted'),
                ],
                [columnHeading],
              ),
              h.div(
                [
                  h.Role('group'),
                  h.AriaLabelledBy('print-columns-label'),
                  h.Class('flex flex-wrap gap-1 rounded-[10px] bg-ground p-1'),
                ],
                [
                  segmentedButton(
                    'cols-auto',
                    'Auto',
                    model.printColumns === 'Auto',
                    Message.SelectedPrintColumns({ columns: 'Auto' }),
                    h,
                  ),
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
                  segmentedButton(
                    'cols-three',
                    '3 columns',
                    model.printColumns === 'Three',
                    Message.SelectedPrintColumns({ columns: 'Three' }),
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
        ],
      ),
      h.div(
        [h.Class('flex flex-wrap items-center gap-x-6 gap-y-2')],
        [
          h.label(
            [
              h.Class(
                'flex min-h-9 cursor-pointer items-center gap-2 text-xs font-medium text-ink',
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
                'flex min-h-9 cursor-pointer items-center gap-2 text-xs font-medium text-ink',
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
          h.label(
            [
              h.Class(
                'flex min-h-9 cursor-pointer items-center gap-2 text-xs font-medium text-ink',
              ),
            ],
            [
              h.input([
                h.Type('checkbox'),
                h.Checked(model.workedSteps === 'Shown'),
                h.OnClick(Message.ClickedToggleWorkedSteps()),
                h.Class('size-4 accent-accent'),
              ]),
              'Include worked steps in answer key',
            ],
          ),
        ],
      ),
      h.div(
        [h.Class('flex flex-wrap items-center gap-2.5')],
        [
          h.button(
            [
              h.Type('button'),
              h.AriaPressed(isPreview ? 'true' : 'false'),
              h.OnClick(Message.ClickedTogglePrintPreview()),
              h.Class(
                `inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-3.5 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${isPreview ? 'border-accent bg-accent-soft text-accent' : 'border-edge bg-surface text-ink hover:border-accent hover:text-accent'}`,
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
              h.Class(
                isPreview
                  ? 'inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-accent px-4 text-xs font-semibold text-on-accent transition-colors duration-150 hover:bg-accent-strong cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'
                  : 'inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-edge bg-surface px-3.5 text-xs font-medium text-ink transition-colors duration-150 hover:border-accent hover:text-accent cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
              ),
            ],
            [iconView('print', h), 'Print worksheet'],
          ),
        ],
      ),
    ],
  )
}

const moreToolsPanelView = (
  model: Model,
  active: ActiveSheet,
  h: HtmlBuilder<Message>,
): Html =>
  h.section(
    [
      h.Role('region'),
      h.AriaLabel('More worksheet options'),
      h.Class(
        'flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4 sm:p-5 print:hidden',
      ),
    ],
    [
      h.div(
        [h.Class('flex flex-wrap items-center justify-between gap-4')],
        [
          Option.match(active.singleTopic, {
            onSome: ({ spec }) => countStepperView(spec, h),
            onNone: () =>
              h.div(
                [h.Class('flex flex-wrap items-center gap-2 text-xs text-muted')],
                [
                  h.span([h.Class('font-semibold text-ink')], ['Topics:']),
                  ...active.mixedSummary.map(label =>
                    h.keyed('span')(
                      label,
                      [h.Class('text-muted')],
                      [label],
                    ),
                  ),
                  h.a(
                    [
                      h.Href(libraryRouter()),
                      h.Class('font-semibold text-accent hover:underline'),
                    ],
                    ['Build another mix'],
                  ),
                ],
              ),
          }),
          h.div(
            [h.Class('flex flex-wrap items-center gap-2')],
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
              copyLinkButtonView(model.linkCopy, h),
              h.span(
                [h.Class('pl-1 font-mono text-xs text-muted tabular-nums')],
                [active.code],
              ),
            ],
          ),
        ],
      ),
      printLayoutPanelView(model, active, h),
    ],
  )

const actionBarView = (
  model: Model,
  active: ActiveSheet,
  h: HtmlBuilder<Message>,
): Html => {
  if (model.viewMode === 'PrintPreview' || model.viewMode === 'Latex') {
    return h.empty
  }

  const answered = answeredCount(active)
  const total = active.problems.length
  const progressPct = total > 0 ? Math.round((answered / total) * 100) : 0
  const tally = tallyOf(active)
  const accuracyPct = total > 0 ? Math.round((tally.correct / total) * 100) : 0
  const hasMissed = active.marking === 'Marked' && tally.correct < total
  const maybeNextLevel =
    active.marking === 'Marked' && accuracyPct >= 80
      ? Option.flatMap(active.singleTopic, ({ topic, spec }) =>
          spec.level < topic.levels.length
            ? Option.some({
                level: spec.level + 1,
                href: linkTo(spec, { level: spec.level + 1 }),
              })
            : Option.none(),
        )
      : Option.none()

  return h.section(
    [
      h.AriaLabel('Results'),
      h.Class(
        'flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4 sm:p-5 print:hidden',
      ),
    ],
    [
      active.marking === 'Marked'
        ? scoreView(active, h)
        : h.div(
            [h.Class('flex flex-col gap-2')],
            [
              h.div(
                [h.Class('flex items-baseline justify-between gap-2')],
                [
                  h.span(
                    [h.Class('text-xs font-medium text-muted')],
                    ['Press Enter to jump to the next answer box.'],
                  ),
                  h.span(
                    [h.Class('font-mono text-xs text-muted tabular-nums')],
                    [`${answered}/${total} answered`],
                  ),
                ],
              ),
              h.div(
                [
                  h.AriaHidden(true),
                  h.Class('h-1.5 w-full overflow-hidden rounded-full bg-ground'),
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
            ],
          ),
      h.div(
        [h.Class('flex flex-wrap items-center justify-between gap-3')],
        [
          h.div(
            [h.Class('flex flex-wrap items-center gap-2.5')],
            [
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
              Option.match(maybeNextLevel, {
                onNone: () => h.empty,
                onSome: ({ level, href }) =>
                  h.a(
                    [
                      h.Href(href),
                      h.Class(
                        'inline-flex h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-good-edge bg-good-soft px-4 text-sm font-semibold text-good transition-colors duration-150 hover:border-good focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                      ),
                    ],
                    [`Try level ${level}`, iconView('chevronRight', h)],
                  ),
              }),
              active.marking === 'Marked'
                ? h.button(
                    [
                      h.Type('button'),
                      h.OnClick(Message.ClickedNewQuestions()),
                      h.Class(SECONDARY_BUTTON),
                    ],
                    ['New set'],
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
            ],
          ),
          h.button(
            [
              h.Type('button'),
              h.AriaPressed(model.answerKey === 'Shown' ? 'true' : 'false'),
              h.OnClick(Message.ClickedToggleAnswerKey()),
              h.Class(
                'inline-flex h-10 shrink-0 items-center whitespace-nowrap rounded-lg px-2 text-sm font-medium text-accent transition-colors duration-150 hover:text-accent-strong cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
              ),
            ],
            [
              model.answerKey === 'Shown'
                ? 'Hide answer key'
                : 'Show answer key',
            ],
          ),
        ],
      ),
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
): Html => {
  if (topic.strand === 'Statistics and probability') {
    const activeTier = Difficulty.difficultyOfLevel(topic, spec.level)
    const tierLevels = Difficulty.levelsInDifficulty(topic, activeTier)

    return h.div(
      [h.Class('flex flex-wrap items-center gap-2.5')],
      [
        h.span(
          [
            h.Id('difficulty-label'),
            h.Class('text-xs font-semibold text-muted'),
          ],
          ['Difficulty'],
        ),
        h.div(
          [
            h.Role('group'),
            h.AriaLabelledBy('difficulty-label'),
            h.Class('inline-flex gap-1 rounded-xl border border-line bg-paper p-0.5'),
          ],
          Difficulty.DIFFICULTY_ORDER.map(tier => {
            const isActive = tier === activeTier
            const targetLevel = Difficulty.levelForDifficulty(topic, tier)
            return h.keyed('a')(
              `difficulty-${tier}`,
              [
                h.Href(linkTo(spec, { level: targetLevel })),
                h.AriaCurrent(isActive ? 'true' : 'false'),
                h.AriaLabel(`${tier} difficulty`),
                h.Class(
                  `inline-flex h-8 items-center justify-center whitespace-nowrap rounded-lg px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${isActive ? 'bg-accent font-semibold text-on-accent' : 'text-muted hover:text-ink'}`,
                ),
              ],
              [tier],
            )
          }),
        ),
        tierLevels.length > 1
          ? h.div(
              [
                h.Role('group'),
                h.AriaLabel('Medium sub-levels'),
                h.Class('flex items-center gap-1'),
              ],
              tierLevels.map(level =>
                h.keyed('a')(
                  `sublevel-${level}`,
                  [
                    h.Href(linkTo(spec, { level })),
                    h.AriaCurrent(level === spec.level ? 'true' : 'false'),
                    h.AriaLabel(`Level ${level}`),
                    h.Class(
                      `flex h-8 items-center justify-center rounded-lg border px-2 text-xs font-medium tabular-nums transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${level === spec.level ? 'border-accent bg-accent-soft font-semibold text-accent' : 'border-edge bg-surface text-muted hover:border-accent hover:text-ink'}`,
                    ),
                  ],
                  [`L${level}`],
                ),
              ),
            )
          : h.empty,
      ],
    )
  }

  return h.div(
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
}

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
  active: ActiveSheet,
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
                [active.title],
              ),
              h.p([h.Class('text-sm text-muted')], [active.subtitle]),
            ],
          ),
          paperScoreBoxView(active.problems.length, 'flex', h),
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
  active: ActiveSheet,
  h: HtmlBuilder<Message>,
): Html => {
  const isPreview = model.viewMode === 'PrintPreview'

  const breadcrumbChildren: ReadonlyArray<Html> = Option.match(
    active.singleTopic,
    {
      onNone: () => [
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
        h.span([h.Class('text-ink')], [active.title]),
      ],
      onSome: ({ topic }) => [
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
        h.span([], [STRAND_VISUALS[topic.strand].displayTitle]),
        h.span([h.AriaHidden(true)], ['/']),
        h.span([], [topic.subStrand]),
        h.span([h.AriaHidden(true)], ['/']),
        h.span([h.Class('text-ink')], [topic.title]),
      ],
    },
  )

  const toolbarLeading: ReadonlyArray<Html> = Option.match(active.singleTopic, {
    onNone: () => [
      h.span(
        [
          h.Class(
            'inline-flex items-center gap-1.5 text-xs font-medium text-muted',
          ),
        ],
        [
          iconView('layers', h),
          `${active.mixedSummary.length} ${active.mixedSummary.length === 1 ? 'topic' : 'topics'} combined`,
        ],
      ),
    ],
    onSome: ({ topic, spec }) => [levelPickerView(topic, spec, h)],
  })

  const sectionThumb = Option.match(active.singleTopic, {
    onNone: () => h.empty,
    onSome: ({ topic }) => {
      const visual = STRAND_VISUALS[topic.strand]
      return h.img([
        h.Src(visual.image),
        h.Alt(visual.alt),
        h.Attribute('referrerpolicy', 'no-referrer'),
        h.Class(
          `hidden h-12 w-16 shrink-0 rounded-xl border border-line object-cover sm:block print:hidden ${strandArtTransitionClass(topic.strand)}`,
        ),
      ])
    },
  })

  const showOptionsActive = model.moreTools === 'Shown' || isPreview

  return h.div(
    [
      h.Class(
        `flex flex-col gap-3.5 ${isPreview ? 'print:hidden' : 'print:mb-4'}`,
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
        breadcrumbChildren,
      ),
      h.div(
        [
          h.Class(
            'flex flex-wrap items-center justify-between gap-x-6 gap-y-3 print:border-b-2 print:border-ink print:pb-3.5',
          ),
        ],
        [
          h.div(
            [h.Class('flex min-w-0 items-center gap-3.5')],
            [
              sectionThumb,
              h.div(
                [h.Class('flex min-w-0 flex-col gap-1')],
                [
                  h.h1(
                    [
                      h.Class(
                        'font-display text-[28px] leading-[1.15] font-semibold tracking-tight text-balance sm:text-[34px] print:text-2xl',
                      ),
                    ],
                    [active.title],
                  ),
                  h.p(
                    [h.Class('text-sm text-muted')],
                    [active.subtitle],
                  ),
                ],
              ),
            ],
          ),
          modeSwitcherView(model, h),
          isPreview
            ? h.empty
            : paperScoreBoxView(active.problems.length, 'hidden print:flex', h),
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
            'flex flex-wrap items-center gap-x-4 gap-y-2.5 rounded-xl border border-line bg-surface px-4 py-2.5 print:hidden',
          ),
        ],
        [
          ...toolbarLeading,
          h.div(
            [h.Class('ml-auto flex flex-wrap items-center gap-2')],
            [
              model.viewMode === 'Interactive' || model.viewMode === 'Focus'
                ? h.button(
                    [
                      h.Type('button'),
                      h.AriaPressed(
                        model.exerciseGuide === 'Shown' ? 'true' : 'false',
                      ),
                      h.OnClick(Message.ClickedToggleGuide()),
                      h.Class(
                        `inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${model.exerciseGuide === 'Shown' ? 'border-accent bg-accent-soft text-accent' : 'border-edge bg-surface text-ink hover:border-accent hover:text-accent'}`,
                      ),
                    ],
                    [iconView('lightbulb', h), 'Guide & tricks'],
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
              h.button(
                [
                  h.Type('button'),
                  h.AriaPressed(showOptionsActive ? 'true' : 'false'),
                  h.OnClick(Message.ClickedToggleMoreTools()),
                  h.Class(
                    `inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${showOptionsActive ? 'border-accent bg-accent-soft text-accent' : 'border-edge bg-surface text-ink hover:border-accent hover:text-accent'}`,
                  ),
                ],
                [iconView('sliders', h), 'More options'],
              ),
            ],
          ),
        ],
      ),
    ],
  )
}

const focusPillTone = (
  ready: ReadyState,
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
  active: ActiveSheet,
  h: HtmlBuilder<Message>,
): Html => {
  const index = clampFocusIndex(active.problems, model.focusQuestion)
  const total = active.problems.length

  return Option.match(Array.get(active.problems, index), {
    onNone: () => h.empty,
    onSome: problem => {
      const parts = Option.getOrElse(
        Array.get(active.responses, index),
        (): ReadonlyArray<string> => [],
      )
      const topicSource = Option.flatten(Array.get(active.topicSources, index))
      const verdict = verdictOf(active, index)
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
                    [`${answeredCount(active)} of ${total} answered`],
                  ),
                ],
              ),
              h.div(
                [
                  h.Role('navigation'),
                  h.AriaLabel('Question navigator'),
                  h.Class('flex flex-wrap gap-1.5'),
                ],
                active.entries.map((navItem, questionIndex) =>
                  h.keyed('button')(
                    navItem.key,
                    [
                      h.Type('button'),
                      h.AriaLabel(`Question ${questionIndex + 1}`),
                      h.AriaCurrent(questionIndex === index ? 'step' : 'false'),
                      h.OnClick(
                        Message.SelectedFocusQuestion({
                          question: questionIndex,
                        }),
                      ),
                      h.Class(
                        `flex size-9 items-center justify-center rounded-lg border font-mono text-xs tabular-nums transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${focusPillTone(active, questionIndex, questionIndex === index)}`,
                      ),
                    ],
                    [`${questionIndex + 1}`],
                  ),
                ),
              ),
            ],
          ),
          h.div(
            [
              h.Class(
                `vt-focus-card flex min-h-[260px] flex-col justify-between gap-8 rounded-2xl border p-7 transition-colors duration-150 sm:p-10 ${questionTone(active.marking, verdict)}`,
              ),
            ],
            [
              h.div(
                [h.Class('flex flex-col gap-5')],
                [
                  h.div(
                    [
                      h.Class(
                        'flex flex-wrap items-center justify-between gap-2',
                      ),
                    ],
                    [
                      h.div(
                        [h.Class('flex flex-wrap items-center gap-2')],
                        [
                          h.span(
                            [
                              h.Class(
                                'font-mono text-xs font-medium text-muted tabular-nums',
                              ),
                            ],
                            [`Question ${index + 1}`],
                          ),
                          Option.match(topicSource, {
                            onNone: () => h.empty,
                            onSome: source =>
                              h.span(
                                [
                                  h.Class(
                                    'rounded-md border border-line bg-paper px-2 py-0.5 font-mono text-[11px] font-medium text-muted',
                                  ),
                                ],
                                [source],
                              ),
                          }),
                        ],
                      ),
                    ],
                  ),
                  body,
                  model.inlineLatex === 'Shown'
                    ? inlineLatexView(problem, '', h)
                    : h.empty,
                  active.marking === 'Marked'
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
  topicSource: Option.Option<string>,
  showWorkedSteps: boolean,
  h: HtmlBuilder<Message>,
): Html => {
  const answerTokens = Problem.answerTokens(problem.answer)
  const number = h.span(
    [h.Class('w-7 shrink-0 font-mono text-xs text-muted tabular-nums')],
    [`${question + 1}.`],
  )
  const sourceBadge = Option.match(topicSource, {
    onNone: () => h.empty,
    onSome: source =>
      h.span(
        [h.Class('font-mono text-[11px] font-medium text-muted')],
        [source],
      ),
  })
  const stepsBlock = showWorkedSteps ? workedStepsView(problem, h) : h.empty

  const content = Option.match(
    Array.findFirst(problem.tokens, Problem.Token.guards.Table),
    {
      onSome: ({ rows }) => {
        const hasBlank = Array.some(rows, row =>
          Array.some(row, Problem.Cell.guards.Blank),
        )
        return h.div(
          [h.Class('flex min-w-0 flex-1 flex-col gap-2')],
          [
            sourceBadge,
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
            hasBlank
              ? h.empty
              : h.p(
                  [
                    h.Class(
                      'font-math text-lg font-medium text-ink tabular-nums',
                    ),
                  ],
                  proseView([Problem.text('Answer:'), ...answerTokens], h),
                ),
            stepsBlock,
          ],
        )
      },
      onNone: () =>
        Problem.isProse(problem.tokens)
          ? h.div(
              [h.Class('flex min-w-0 flex-1 flex-col gap-1')],
              [
                sourceBadge,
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
                stepsBlock,
              ],
            )
          : Problem.isEquation(problem.tokens)
            ? h.div(
                [h.Class('flex min-w-0 flex-1 flex-col gap-1')],
                [
                  sourceBadge,
                  h.div(
                    [
                      h.Class(
                        'flex flex-wrap items-center gap-x-2.5 gap-y-1 font-math text-lg font-medium text-ink tabular-nums',
                      ),
                    ],
                    [
                      ...tokensView(problem.tokens, h),
                      h.span([h.Class('px-1 font-math text-muted')], ['⇒']),
                      ...tokensView(answerTokens, h),
                    ],
                  ),
                  stepsBlock,
                ],
              )
            : h.div(
                [h.Class('flex min-w-0 flex-1 flex-col gap-1')],
                [
                  sourceBadge,
                  h.div(
                    [
                      h.Class(
                        'flex flex-wrap items-center gap-2.5 font-math text-lg font-medium text-ink tabular-nums',
                      ),
                    ],
                    Problem.withAnswer(
                      problem.tokens,
                      token => tokenView(token, h),
                      h.span([h.Class('font-math text-muted')], ['=']),
                      tokensView(answerTokens, h),
                    ),
                  ),
                  stepsBlock,
                ],
              ),
    },
  )

  return h.keyed('li')(
    itemKey(problem, topicSource),
    [h.Class('flex min-h-11 items-baseline gap-2.5 break-inside-avoid')],
    [number, content],
  )
}

const answerKeyView = (
  model: Model,
  active: ActiveSheet,
  h: HtmlBuilder<Message>,
): Html => {
  const isPreview = model.viewMode === 'PrintPreview'
  const showWorkedSteps = model.workedSteps === 'Shown'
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

  const keyCols = showWorkedSteps
    ? isPreview
      ? 'mt-5 grid grid-cols-1 gap-x-8 gap-y-5 print:grid-cols-1'
      : 'mt-5 grid grid-cols-[repeat(auto-fill,minmax(min(100%,340px),1fr))] gap-x-8 gap-y-5 print:grid-cols-1'
    : isPreview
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
            'flex flex-wrap items-center justify-between gap-3 border-b-2 border-ink pb-3',
          ),
        ],
        [
          h.h2(
            [
              h.Class(
                'font-display text-xl font-semibold tracking-tight text-ink',
              ),
            ],
            [active.answerKeyTitle],
          ),
          h.div(
            [h.Class('flex flex-wrap items-center gap-3')],
            [
              h.button(
                [
                  h.Type('button'),
                  h.AriaPressed(showWorkedSteps ? 'true' : 'false'),
                  h.OnClick(Message.ClickedToggleWorkedSteps()),
                  h.Class(
                    `inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent print:hidden ${showWorkedSteps ? 'border-accent bg-accent-soft text-accent' : 'border-edge bg-surface text-ink hover:border-accent hover:text-accent'}`,
                  ),
                ],
                [
                  iconView('steps', h),
                  showWorkedSteps ? 'Hide worked steps' : 'Show worked steps',
                ],
              ),
              h.span(
                [h.Class('font-mono text-xs text-muted tabular-nums')],
                [active.code],
              ),
            ],
          ),
        ],
      ),
      h.ol(
        [h.Class(keyCols)],
        active.problems.map((problem, question) =>
          answerKeyItemView(
            problem,
            question,
            Option.flatten(Array.get(active.topicSources, question)),
            showWorkedSteps,
            h,
          ),
        ),
      ),
      h.p(
        [
          h.Class(
            'mt-6 border-t border-line pt-3 text-right font-mono text-xs text-muted tabular-nums',
          ),
        ],
        [active.code],
      ),
    ],
  )
}

const pageView = (children: ReadonlyArray<Html>, h: HtmlBuilder<Message>) =>
  h.div(
    [
      h.Class(
        'mx-auto flex max-w-[1040px] flex-col gap-5 px-4 py-6 sm:px-8 sm:py-8 print:max-w-none print:gap-0 print:p-0',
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
  active: ActiveSheet,
  h: HtmlBuilder<Message>,
): Html => {
  const showWorkedSteps = model.workedSteps === 'Shown'
  const texDocument = Latex.customWorksheetDocument({
    title: active.title,
    subtitle: active.subtitle,
    answerKeyTitle: active.answerKeyTitle,
    code: active.code,
    problems: active.problems,
    columns: SheetLayout.resolveSheetColumns(
      model.printColumns,
      active.problems,
    ),
    spacing: model.printSpacing,
    includeStudentHeader: model.studentHeader === 'Shown',
    includeAnswerKey: model.printedKey === 'Included',
    includeWorkedSteps: showWorkedSteps,
  })
  const snippets = Latex.questionsListLatex(
    active.problems,
    model.latexAnswers === 'Included',
    showWorkedSteps,
  )
  const isDocument = model.latexFormat === 'Document'
  const source = isDocument ? texDocument : snippets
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
              !isDocument && model.latexAnswers === 'Included'
                ? h.label(
                    [
                      h.Class(
                        'inline-flex min-h-9 cursor-pointer items-center gap-2 text-xs font-medium text-ink',
                      ),
                    ],
                    [
                      h.input([
                        h.Type('checkbox'),
                        h.Checked(showWorkedSteps),
                        h.OnClick(Message.ClickedToggleWorkedSteps()),
                        h.Class('size-4 accent-accent'),
                      ]),
                      'Include worked steps',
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
                  h.Attribute('download', active.filename),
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
            ? 'Ready to compile with pdflatex, XeLaTeX, or Overleaf (amsmath, amssymb, enumitem, tikz for diagrams). Print layout controls on the right update columns, spacing, header, answer key, and worked steps live.'
            : 'Numbered LaTeX math expressions ready to paste into exams, slides, or Markdown.',
        ],
      ),
    ],
  )
}

const fromReady = (topic: Topic, ready: ReadySheet): ActiveSheet => {
  const description = pipe(
    Catalog.findLevel(topic, ready.spec.level),
    Option.match({ onNone: () => '', onSome: level => level.description }),
  )
  const subtitle =
    topic.strand === 'Statistics and probability'
      ? `${Difficulty.difficultyOfLevel(topic, ready.spec.level)} (Level ${ready.spec.level}) · ${description}`
      : `Level ${ready.spec.level} · ${description}`
  return {
    title: topic.title,
    subtitle,
    answerKeyTitle: `Answer key: ${topic.title}, level ${ready.spec.level}`,
    code: worksheetCode(ready.spec),
    filename: `${ready.spec.topicId}-level-${ready.spec.level}-${ready.spec.seed}.tex`,
    problems: ready.problems,
    entries: Array.map(ready.problems, problem => ({
      problem,
      topicSource: Option.none(),
      key: Problem.questionText(problem),
    })),
    responses: ready.responses,
    marking: ready.marking,
    shortBy: ready.spec.count - ready.problems.length,
    topicSources: Array.map(ready.problems, () => Option.none()),
    singleTopic: Option.some({ topic, spec: ready.spec, description }),
    mixedSummary: [],
    guideTopics: [topic],
  }
}

const fromReadyMixed = (ready: ReadyMixedSheet): ActiveSheet => {
  const requestedCount = ready.spec.items.reduce(
    (sum, item) => sum + item.count,
    0,
  )
  const mixedSummary = Array.getSomes(
    Array.map(ready.spec.items, item =>
      Option.map(
        Catalog.findTopic(item.topicId),
        topic => `${topic.title} (L${item.level} × ${item.count})`,
      ),
    ),
  )
  const uniqueTopicIds = Array.dedupe(
    Array.map(ready.spec.items, item => item.topicId),
  )
  const guideTopics = Array.getSomes(Array.map(uniqueTopicIds, Catalog.findTopic))
  const entries: ReadonlyArray<SheetEntry> = Array.map(
    ready.mixedProblems,
    item => {
      const topicSource = Option.some(`${item.topicTitle} · Level ${item.level}`)
      return {
        problem: item.problem,
        topicSource,
        key: itemKey(item.problem, topicSource),
      }
    },
  )
  return {
    title: 'Mixed Practice Worksheet',
    subtitle: `${ready.spec.items.length} ${ready.spec.items.length === 1 ? 'topic' : 'topics'} · ${ready.mixedProblems.length} questions`,
    answerKeyTitle: 'Answer key: Mixed Practice Worksheet',
    code: `Mixed sheet mix-${ready.spec.seed}`,
    filename: `mixed-worksheet-${ready.spec.seed}.tex`,
    problems: Array.map(ready.mixedProblems, item => item.problem),
    entries,
    responses: ready.responses,
    marking: ready.marking,
    shortBy: requestedCount - ready.mixedProblems.length,
    topicSources: Array.map(entries, entry => entry.topicSource),
    singleTopic: Option.none(),
    mixedSummary,
    guideTopics,
  }
}

const readyView = (
  model: Model,
  active: ActiveSheet,
  h: HtmlBuilder<Message>,
): Html => {
  const isPreview = model.viewMode === 'PrintPreview'
  const isFocus = model.viewMode === 'Focus'
  const isLatex = model.viewMode === 'Latex'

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
        isPreview ? paperHeaderView(model, active, h) : h.empty,
        h.ol(
          [h.Class(columnClasses(model.printColumns, active.problems, isPaper))],
          active.problems.map((problem, question) =>
            questionView(model, active, problem, question, isPaper, h),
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
          [active.code],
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
                  answerKeyView(model, active, h),
                ],
              )
            : h.empty,
        ],
      )
    : isFocus
      ? h.div(
          [],
          [
            focusDeckView(model, active, h),
            sheetBody(true, 'hidden print:block'),
          ],
        )
      : isLatex
        ? h.div(
            [],
            [
              latexStudioView(model, active, h),
              sheetBody(true, 'hidden print:block'),
            ],
          )
        : sheetBody(false, '')

  return pageView(
    [
      headingView(model, active, h),
      model.moreTools === 'Shown' || isPreview
        ? moreToolsPanelView(model, active, h)
        : h.empty,
      model.exerciseGuide === 'Shown' &&
      (model.viewMode === 'Interactive' || model.viewMode === 'Focus')
        ? exerciseGuideView(active, h)
        : h.empty,
      active.shortBy > 0
        ? h.p(
            [
              h.Class(
                'rounded-xl border border-warn-edge bg-warn-soft px-4 py-3 text-sm text-warn print:hidden',
              ),
            ],
            [
              Option.isSome(active.singleTopic)
                ? `This level only has ${active.problems.length} different questions, so the sheet is ${active.shortBy} short.`
                : `Some selected levels had fewer unique questions available, so the sheet is ${active.shortBy} short.`,
            ],
          )
        : h.empty,
      h.div([h.Class('vt-worksheet-stage')], [primaryWorkspace]),
      actionBarView(model, active, h),
      isPreview ? h.empty : answerKeyView(model, active, h),
    ],
    h,
  )
}

export const view = Submodel.defineView<Model, Message>((model, h): Html =>
  Sheet.match<Html>(model.sheet, {
    Idle: () => preparingView(h),
    AwaitingSeed: () => preparingView(h),
    Generating: () => preparingView(h),
    AwaitingMixedSeed: () => preparingView(h),
    GeneratingMixed: () => preparingView(h),
    UnknownTopic: ({ topicId }) =>
      statusView(
        'Topic not found',
        `There is no topic called “${topicId}”.`,
        h,
      ),
    InvalidMix: () =>
      statusView(
        'No topics selected',
        'Pick one or more topics in the library to build a mixed worksheet.',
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
        onSome: topic => readyView(model, fromReady(topic, ready), h),
      }),
    ReadyMixed: ready => readyView(model, fromReadyMixed(ready), h),
  }),
)

export const title = (model: Model): Option.Option<string> =>
  Sheet.match(model.sheet, {
    Idle: () => Option.none(),
    UnknownTopic: () => Option.none(),
    InvalidMix: () => Option.none(),
    AwaitingSeed: ({ topicId }) =>
      Option.map(Catalog.findTopic(topicId), topic => topic.title),
    Generating: ({ spec }) =>
      Option.map(Catalog.findTopic(spec.topicId), topic => topic.title),
    Ready: ({ spec }) =>
      Option.map(Catalog.findTopic(spec.topicId), topic => topic.title),
    AwaitingMixedSeed: () => Option.some('Mixed Practice Worksheet'),
    GeneratingMixed: () => Option.some('Mixed Practice Worksheet'),
    ReadyMixed: () => Option.some('Mixed Practice Worksheet'),
  })
