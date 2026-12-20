import { Option } from 'effect'
import type { Runtime } from 'foldkit'

import type { Message, Model } from './main'
import type { Worksheet } from './page'

const isPreparingSheet = (sheet: Worksheet.Sheet): boolean =>
  sheet._tag === 'AwaitingSeed' ||
  sheet._tag === 'Generating' ||
  sheet._tag === 'AwaitingMixedSeed' ||
  sheet._tag === 'GeneratingMixed'

const isReadySheet = (sheet: Worksheet.Sheet): boolean =>
  sheet._tag === 'Ready' || sheet._tag === 'ReadyMixed'

const optionStringEqual = (
  a: Option.Option<string>,
  b: Option.Option<string>,
): boolean => {
  if (Option.isNone(a) && Option.isNone(b)) {
    return true
  }
  if (Option.isSome(a) && Option.isSome(b)) {
    return a.value === b.value
  }
  return false
}

const sheetIdentity = (sheet: Worksheet.Sheet): string => {
  if (sheet._tag === 'Ready') {
    const { topicId, level, count, seed } = sheet.spec
    return `ready:${topicId}:${level}:${count}:${seed}`
  }
  if (sheet._tag === 'ReadyMixed') {
    const items = sheet.spec.items
      .map(item => `${item.topicId}:${item.level}:${item.count}`)
      .join(',')
    return `mixed:${items}:${sheet.spec.seed}`
  }
  return sheet._tag
}

const matNavigationTransition = (
  previousModel: Model,
  model: Model,
): Runtime.ViewTransitionDecision => {
  if (!optionStringEqual(previousModel.maybeStrand, model.maybeStrand)) {
    if (Option.isNone(previousModel.maybeStrand)) {
      return { types: ['drill-in'] }
    }
    if (Option.isNone(model.maybeStrand)) {
      return { types: ['drill-out'] }
    }
    return { types: ['tab-switch'] }
  }

  if (!optionStringEqual(previousModel.maybeSubStrand, model.maybeSubStrand)) {
    return { types: ['tab-switch'] }
  }

  if (
    previousModel.comingSoon !== model.comingSoon ||
    previousModel.statsDifficulty !== model.statsDifficulty
  ) {
    return { types: ['tab-switch'] }
  }

  return false
}

/** Decides when Foldkit wraps a DOM patch in the browser View Transitions API
 *  (`document.startViewTransition`) and tags it with a semantic transition type
 *  so CSS can drive shared-element morphs and directional animations.
 *
 *  High-frequency text input (search typing, typing answers) always returns
 *  `false` so keystrokes stay instantaneous. */
export const viewTransition: Runtime.ViewTransitionConfig<Model, Message> = ({
  previousModel,
  model,
  message,
}) => {
  if (message._tag === 'UpdatedSearchText') {
    return false
  }
  if (
    message._tag === 'GotWorksheetMessage' &&
    (message.message._tag === 'UpdatedAnswer' ||
      message.message._tag === 'SelectedChoice')
  ) {
    return false
  }

  const prevRoute = previousModel.route._tag
  const nextRoute = model.route._tag

  // Route-level navigation (Main Mat <-> Worksheet <-> MixedWorksheet)
  if (prevRoute !== nextRoute) {
    if (nextRoute === 'Library') {
      return { types: ['drill-out'] }
    }
    if (
      (nextRoute === 'Worksheet' || nextRoute === 'MixedWorksheet') &&
      isPreparingSheet(model.worksheetPage.sheet)
    ) {
      return false
    }
    return { types: ['drill-in'] }
  }

  // Library (Main Mat) interactions
  if (nextRoute === 'Library') {
    if (previousModel.mixBuilder !== model.mixBuilder) {
      return { types: ['panel-toggle'] }
    }
    return matNavigationTransition(previousModel, model)
  }

  // Worksheet & MixedWorksheet interactions
  if (nextRoute === 'Worksheet' || nextRoute === 'MixedWorksheet') {
    // Opening or closing the centralized Math Mat drawer
    if (previousModel.matDrawer !== model.matDrawer) {
      return {
        types: [model.matDrawer === 'Open' ? 'drawer-open' : 'drawer-close'],
      }
    }

    // Navigating inside the open Math Mat drawer
    if (model.matDrawer === 'Open') {
      return matNavigationTransition(previousModel, model)
    }

    const prevWs = previousModel.worksheetPage
    const nextWs = model.worksheetPage

    // Worksheet finished generating or switched level/count/seed
    if (
      isReadySheet(nextWs.sheet) &&
      sheetIdentity(prevWs.sheet) !== sheetIdentity(nextWs.sheet)
    ) {
      return { types: ['sheet-refresh'] }
    }

    // Switching Sheet / Focus / Print / LaTeX mode
    if (prevWs.viewMode !== nextWs.viewMode) {
      return { types: ['tab-switch'] }
    }

    // Stepping forward or backward through Focus mode questions
    if (
      nextWs.viewMode === 'Focus' &&
      prevWs.focusQuestion !== nextWs.focusQuestion
    ) {
      return {
        types: [
          nextWs.focusQuestion > prevWs.focusQuestion
            ? 'slide-forward'
            : 'slide-back',
        ],
      }
    }

    // Toggling Guide & tricks, More options, Answer key, Worked steps, LaTeX format, or Column layout
    if (
      prevWs.exerciseGuide !== nextWs.exerciseGuide ||
      prevWs.moreTools !== nextWs.moreTools ||
      prevWs.answerKey !== nextWs.answerKey ||
      prevWs.workedSteps !== nextWs.workedSteps ||
      prevWs.latexFormat !== nextWs.latexFormat ||
      prevWs.printColumns !== nextWs.printColumns
    ) {
      return { types: ['panel-toggle'] }
    }
  }

  return false
}
