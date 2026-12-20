import { Effect, Option } from 'effect'
import { Command, click, expect, given, role, scene, text } from 'foldkit/scene'
import { describe, test } from 'vitest'

import { Catalog } from './core'
import { AppRoute, ClearHistory, Message, Model, update, view } from './main'
import { Worksheet } from './page'

const library = Model.make({
  route: AppRoute.Library(),
  searchText: '',
  maybeStrand: Option.none(),
  comingSoon: 'Hidden',
  worksheetPage: Worksheet.initialModel,
})

const showComingSoon = role('switch', { name: 'Show coming soon' })

describe('library', () => {
  test('opens on the centralized Main Mat and drills through section tiles and inner tabs', () => {
    scene(
      { update, view },
      given(library),
      expect(role('region', { name: 'Math navigation mat' })).toExist(),
      expect(role('heading', { name: 'Choose a branch of math' })).toExist(),
      expect(showComingSoon).not.toBeChecked(),
      expect(role('button', { name: /^Mechanics/ })).toBeAbsent(),
      expect(text('Adding fractions')).toBeAbsent(),
      click(role('button', { name: /^Number/ })),
      expect(role('heading', { name: 'Number' })).toExist(),
      expect(text('Adding fractions')).toExist(),
      click(role('button', { name: /^Fractions/ })),
      expect(text('Adding fractions')).toExist(),
      expect(text('Reading a number line')).toBeAbsent(),
      click(showComingSoon),
      expect(showComingSoon).toBeChecked(),
      expect(role('button', { name: 'Mechanics' })).toExist(),
      click(role('button', { name: 'Mechanics' })),
      expect(text('Projectiles')).toExist(),
      click(showComingSoon),
      expect(text('Projectiles')).toBeAbsent(),
    )
  })

  test('builds a mixed-topic custom worksheet across Main Mat section tabs', () => {
    scene(
      { update, view },
      given(library),
      click(role('button', { name: /^Number/ })),
      click(role('button', { name: 'Add Adding fractions to mixed sheet' })),
      expect(text('Custom mixed-topic worksheet')).toExist(),
      click(role('button', { name: 'Geometry and measures' })),
      click(role('button', { name: "Add Pythagoras' theorem to mixed sheet" })),
      expect(
        role('link', { name: 'Build mixed worksheet (8)' }),
      ).toHaveAttr(
        'href',
        '/mix?items=fraction-add%3A1%3A4%2Cpythagoras%3A1%3A4',
      ),
    )
  })

  test('opens the centralized Math Mat drawer from any worksheet to jump between exercises', () => {
    const spec: Catalog.WorksheetSpec = {
      topicId: 'add',
      level: 1,
      count: 2,
      seed: 'mat001',
    }
    const problems = Effect.runSync(Catalog.generateWorksheet(spec))
    const onWorksheet = Model.make({
      route: AppRoute.Worksheet({
        topicId: spec.topicId,
        level: spec.level,
        count: Option.some(spec.count),
        seed: Option.some(spec.seed),
      }),
      searchText: '',
      maybeStrand: Option.none(),
      comingSoon: 'Hidden',
      worksheetPage: Worksheet.Model.make({
        sheet: Worksheet.Sheet.Ready({
          spec,
          problems,
          responses: problems.map(() => ['']),
          marking: 'Unmarked',
        }),
        answerKey: 'Hidden',
        printedKey: 'Included',
      }),
    })

    scene(
      { update, view },
      given(onWorksheet),
      expect(
        role('dialog', { name: 'Math navigation mat drawer' }),
      ).toBeAbsent(),
      click(role('button', { name: 'Math mat' })),
      expect(
        role('dialog', { name: 'Math navigation mat drawer' }),
      ).toExist(),
      click(role('button', { name: /^Calculus/ })),
      expect(text('Differentiating polynomials')).toExist(),
      click(role('button', { name: 'Close math mat' })),
      expect(
        role('dialog', { name: 'Math navigation mat drawer' }),
      ).toBeAbsent(),
    )
  })

  test('drills into Statistics & Probability from the Main Mat to mean, median/mode, standard deviation, and probability', () => {
    scene(
      { update, view },
      given(library),
      click(role('button', { name: /^Statistics & Probability/ })),
      expect(role('heading', { name: 'Statistics & Probability' })).toExist(),
      expect(text('Mean')).toExist(),
      expect(text('Median, mode and range')).toExist(),
      expect(text('Standard deviation & variance')).toExist(),
      expect(text('Basic probability')).toExist(),
      expect(text('Combinatorics (nPr & nCr)')).toExist(),
      expect(text('Two-way tables & conditional probability')).toExist(),
      expect(role('button', { name: 'Easy' })).toHaveAttr(
        'aria-pressed',
        'true',
      ),
      expect(role('link', { name: 'Mean' })).toHaveAttr('href', '/topic/mean/1'),
      click(role('button', { name: 'Medium' })),
      expect(role('button', { name: 'Medium' })).toHaveAttr(
        'aria-pressed',
        'true',
      ),
      expect(role('link', { name: 'Mean' })).toHaveAttr('href', '/topic/mean/2'),
      expect(role('link', { name: 'Combinatorics (nPr & nCr)' })).toHaveAttr(
        'href',
        '/topic/combinatorics/2',
      ),
      click(role('button', { name: 'Hard' })),
      expect(role('link', { name: 'Mean' })).toHaveAttr('href', '/topic/mean/4'),
      expect(role('link', { name: 'Combinatorics (nPr & nCr)' })).toHaveAttr(
        'href',
        '/topic/combinatorics/3',
      ),
      click(role('button', { name: /^Probability/ })),
      expect(text('Basic probability')).toExist(),
      expect(text('Standard deviation & variance')).toBeAbsent(),
    )
  })

  test('shows Your progress strip, Best X% on exercise tiles, and inline Clear history confirmation', () => {
    const withHistory = Model.make({
      route: AppRoute.Library(),
      searchText: '',
      maybeStrand: Option.none(),
      comingSoon: 'Hidden',
      history: {
        version: 1,
        sessions: [
          {
            id: 'h1',
            topicId: 'analog-clock',
            topicTitle: 'Reading an analog clock',
            level: 1,
            seed: 'clk001',
            correct: 9,
            total: 10,
            completedAt: 1_700_000_000_000,
            dateKey: '2026-12-19',
          },
        ],
      },
      todayKey: '2026-12-19',
      worksheetPage: Worksheet.initialModel,
    })

    scene(
      { update, view },
      given(withHistory),
      expect(role('region', { name: 'Your progress' })).toExist(),
      expect(text('1 session')).toExist(),
      expect(text('1-day streak')).toExist(),
      expect(text('Reading an analog clock · L1 · 9/10')).toExist(),
      click(role('button', { name: /^Geometry and measures/ })),
      expect(text('Best 90%', { exact: false })).toExist(),
      click(role('button', { name: 'Main mat' })),
      click(role('button', { name: 'Clear history' })),
      expect(text('Clear all?')).toExist(),
      click(role('button', { name: 'Cancel' })),
      expect(role('region', { name: 'Your progress' })).toExist(),
      click(role('button', { name: 'Clear history' })),
      click(role('button', { name: 'Confirm' })),
      Command.resolve(ClearHistory, Message.CompletedClearHistory()),
      expect(role('region', { name: 'Your progress' })).toBeAbsent(),
    )
  })
})
