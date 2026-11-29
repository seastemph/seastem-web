const lines = values => values.map(value => value.trim()).filter(Boolean)

export function prepareWebsiteDraft(draft) {
  return {
    ...draft,
    name: draft.name.trim(),
    tiers: draft.tiers.map(tier => ({
      id: tier.id, name: tier.name.trim(), prices: tier.prices,
      inclusions: lines(tier.inclusions), includedAddonIds: tier.includedAddonIds,
    })),
    addons: draft.addons.map(addon => ({ ...addon, name: addon.name.trim() })),
  }
}

export function prepareMarketingDraft(draft) {
  return {
    id: draft.id, service: draft.service, billing: draft.billing, name: draft.name.trim(),
    plans: draft.plans.map(plan => ({
      id: plan.id, name: plan.name.trim(),
      prices: draft.billing === 'monthly' ? plan.prices : null,
      inclusions: lines(plan.inclusions), scope: plan.scope.trim(),
      summaryNote: plan.summaryNote.trim(), delivery: plan.delivery.trim(), visible: plan.visible,
    })),
  }
}

export function publicationStatus(record, marketing = false) {
  if (!record.published) return 'Unpublished'
  const draft = marketing ? { ...record.draft, plans: record.draft.plans.filter(plan => plan.visible) } : record.draft
  return JSON.stringify(draft) === JSON.stringify(record.published) ? 'Published' : 'Unpublished changes'
}
