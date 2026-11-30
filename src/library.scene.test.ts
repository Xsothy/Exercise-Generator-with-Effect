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
  test('lists only ready topics until coming soon is switched on', () => {
    scene(
      { update, view },
      given(library),
      expect(showComingSoon).not.toBeChecked(),
      expect(text('Adding fractions')).toExist(),
      expect(text('Projectiles')).toBeAbsent(),
      expect(role('button', { name: /^Mechanics/ })).toBeAbsent(),
      click(showComingSoon),
      expect(showComingSoon).toBeChecked(),
      expect(text('Projectiles')).toExist(),
      expect(role('button', { name: /^Mechanics/ })).toExist(),
      click(showComingSoon),
      expect(text('Projectiles')).toBeAbsent(),
    )
  })
})
