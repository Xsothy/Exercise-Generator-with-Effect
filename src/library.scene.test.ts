import { Option } from 'effect'
import { click, expect, given, role, scene, text } from 'foldkit/scene'
import { describe, test } from 'vitest'

import { AppRoute, Model, update, view } from './main'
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
  test('opens on the visual section hub and drills through main and sub-section tabs', () => {
    scene(
      { update, view },
      given(library),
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

  test('builds a mixed-topic custom worksheet across math section tabs', () => {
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
})
