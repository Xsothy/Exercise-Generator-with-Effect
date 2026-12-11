import { Effect, Option } from 'effect'
import { describe, expect, test } from 'vitest'

import { Catalog, Strand } from './core'
import { AppRoute, Message, Model } from './main'
import { Worksheet } from './page'
import { viewTransition } from './view-transition'
import {
  strandArtTransitionClass,
  strandTitleTransitionClass,
  strandTransitionKey,
} from './view/transitions'

const libraryModel = Model.make({
  route: AppRoute.Library(),
  searchText: '',
  maybeStrand: Option.none(),
  comingSoon: 'Hidden',
  worksheetPage: Worksheet.initialModel,
})

const makeReadyWorksheetModel = (overrides?: {
  seed?: string
  viewMode?: 'Interactive' | 'Focus' | 'PrintPreview' | 'Latex'
  focusQuestion?: number
  exerciseGuide?: 'Hidden' | 'Shown'
  matDrawer?: 'Closed' | 'Open'
  maybeStrand?: Option.Option<'Number' | 'Algebra and functions'>
}) => {
  const spec: Catalog.WorksheetSpec = {
    topicId: 'add',
    level: 1,
    count: 4,
    seed: overrides?.seed ?? 'vt001',
  }
  const problems = Effect.runSync(Catalog.generateWorksheet(spec))
  return Model.make({
    route: AppRoute.Worksheet({
      topicId: spec.topicId,
      level: spec.level,
      count: Option.some(spec.count),
      seed: Option.some(spec.seed),
    }),
    searchText: '',
    maybeStrand: overrides?.maybeStrand ?? Option.none(),
    comingSoon: 'Hidden',
    matDrawer: overrides?.matDrawer ?? 'Closed',
    worksheetPage: Worksheet.Model.make({
      sheet: Worksheet.Sheet.Ready({
        spec,
        problems,
        responses: problems.map(() => ['']),
        marking: 'Unmarked',
      }),
      answerKey: 'Hidden',
      printedKey: 'Included',
      viewMode: overrides?.viewMode ?? 'Interactive',
      focusQuestion: overrides?.focusQuestion ?? 0,
      exerciseGuide: overrides?.exerciseGuide ?? 'Hidden',
    }),
  })
}

describe('viewTransition', () => {
  test('assigns unique CSS-safe transition keys and classes for every strand', () => {
    const keys = Strand.literals.map(strandTransitionKey)
    expect(new Set(keys).size).toBe(Strand.literals.length)
    for (const strand of Strand.literals) {
      expect(strandTransitionKey(strand)).toMatch(/^[a-z]+$/)
      expect(strandArtTransitionClass(strand)).toBe(
        `vt-strand-art-${strandTransitionKey(strand)}`,
      )
      expect(strandTitleTransitionClass(strand)).toBe(
        `vt-strand-title-${strandTransitionKey(strand)}`,
      )
    }
  })

  test('uses drill-in, drill-out, and tab-switch across the Main Mat', () => {
    const inNumber = Model.make({
      ...libraryModel,
      maybeStrand: Option.some('Number'),
    })
    const inGeometry = Model.make({
      ...libraryModel,
      maybeStrand: Option.some('Geometry and measures'),
    })
    const inFractions = Model.make({
      ...inNumber,
      maybeSubStrand: Option.some('Fractions'),
    })

    expect(
      viewTransition({
        previousModel: libraryModel,
        model: inNumber,
        message: Message.SelectedStrand({ maybeStrand: Option.some('Number') }),
      }),
    ).toEqual({ types: ['drill-in'] })

    expect(
      viewTransition({
        previousModel: inNumber,
        model: libraryModel,
        message: Message.SelectedStrand({ maybeStrand: Option.none() }),
      }),
    ).toEqual({ types: ['drill-out'] })

    expect(
      viewTransition({
        previousModel: inNumber,
        model: inGeometry,
        message: Message.SelectedStrand({
          maybeStrand: Option.some('Geometry and measures'),
        }),
      }),
    ).toEqual({ types: ['tab-switch'] })

    expect(
      viewTransition({
        previousModel: inNumber,
        model: inFractions,
        message: Message.SelectedSubStrand({
          maybeSubStrand: Option.some('Fractions'),
        }),
      }),
    ).toEqual({ types: ['tab-switch'] })
  })

  test('transitions routes between Main Mat and ready worksheets while skipping loading states', () => {
    const readyWorksheet = makeReadyWorksheetModel()
    const awaitingWorksheet = Model.make({
      ...libraryModel,
      route: AppRoute.Worksheet({
        topicId: 'add',
        level: 1,
        count: Option.none(),
        seed: Option.none(),
      }),
      worksheetPage: Worksheet.Model.make({
        sheet: Worksheet.Sheet.AwaitingSeed({
          topicId: 'add',
          level: 1,
          count: 10,
        }),
        answerKey: 'Hidden',
        printedKey: 'Included',
      }),
    })

    expect(
      viewTransition({
        previousModel: libraryModel,
        model: awaitingWorksheet,
        message: Message.CompletedNavigateInternal(),
      }),
    ).toBe(false)

    expect(
      viewTransition({
        previousModel: libraryModel,
        model: readyWorksheet,
        message: Message.GotWorksheetMessage({
          message: Worksheet.Message.CompletedGenerateWorksheet({
            spec: { topicId: 'add', level: 1, count: 4, seed: 'vt001' },
            problems: [],
          }),
        }),
      }),
    ).toEqual({ types: ['drill-in'] })

    expect(
      viewTransition({
        previousModel: readyWorksheet,
        model: libraryModel,
        message: Message.CompletedNavigateInternal(),
      }),
    ).toEqual({ types: ['drill-out'] })
  })

  test('animates Math Mat drawer, worksheet modes, focus slides, and panels', () => {
    const base = makeReadyWorksheetModel()
    const drawerOpen = makeReadyWorksheetModel({ matDrawer: 'Open' })
    const focusQ0 = makeReadyWorksheetModel({
      viewMode: 'Focus',
      focusQuestion: 0,
    })
    const focusQ1 = makeReadyWorksheetModel({
      viewMode: 'Focus',
      focusQuestion: 1,
    })
    const guideShown = makeReadyWorksheetModel({ exerciseGuide: 'Shown' })

    expect(
      viewTransition({
        previousModel: base,
        model: drawerOpen,
        message: Message.ClickedToggleMatDrawer(),
      }),
    ).toEqual({ types: ['drawer-open'] })

    expect(
      viewTransition({
        previousModel: drawerOpen,
        model: base,
        message: Message.ClickedToggleMatDrawer(),
      }),
    ).toEqual({ types: ['drawer-close'] })

    expect(
      viewTransition({
        previousModel: base,
        model: focusQ0,
        message: Message.GotWorksheetMessage({
          message: Worksheet.Message.SelectedViewMode({ mode: 'Focus' }),
        }),
      }),
    ).toEqual({ types: ['tab-switch'] })

    expect(
      viewTransition({
        previousModel: focusQ0,
        model: focusQ1,
        message: Message.GotWorksheetMessage({
          message: Worksheet.Message.SelectedFocusQuestion({ question: 1 }),
        }),
      }),
    ).toEqual({ types: ['slide-forward'] })

    expect(
      viewTransition({
        previousModel: focusQ1,
        model: focusQ0,
        message: Message.GotWorksheetMessage({
          message: Worksheet.Message.SelectedFocusQuestion({ question: 0 }),
        }),
      }),
    ).toEqual({ types: ['slide-back'] })

    expect(
      viewTransition({
        previousModel: base,
        model: guideShown,
        message: Message.GotWorksheetMessage({
          message: Worksheet.Message.ClickedToggleGuide(),
        }),
      }),
    ).toEqual({ types: ['panel-toggle'] })
  })

  test('keeps text input and answer entry instantaneous without view transitions', () => {
    const base = makeReadyWorksheetModel()

    expect(
      viewTransition({
        previousModel: libraryModel,
        model: Model.make({ ...libraryModel, searchText: 'frac' }),
        message: Message.UpdatedSearchText({ value: 'frac' }),
      }),
    ).toBe(false)

    expect(
      viewTransition({
        previousModel: base,
        model: base,
        message: Message.GotWorksheetMessage({
          message: Worksheet.Message.UpdatedAnswer({
            question: 0,
            part: 0,
            value: '42',
          }),
        }),
      }),
    ).toBe(false)
  })
})
