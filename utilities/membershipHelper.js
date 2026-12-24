const DEFAULT_MEMBERSHIP_RULES = {
  freeDeliveryEnabled: true,
  freeDeliveryMinOrder: 0,
  memberDiscountEnabled: true,
  earlyAccessEnabled: false,
  earlyAccessHours: 24,
  memberCouponsEnabled: true,
  monthlyPrice: 99,
  quarterlyPrice: 299,
  annualPrice: 999,
};

function getMembershipRules(settingDoc) {
  const raw = settingDoc?.membershipRules || {};
  return {
    freeDeliveryEnabled:
      raw.freeDeliveryEnabled !== undefined
        ? Boolean(raw.freeDeliveryEnabled)
        : DEFAULT_MEMBERSHIP_RULES.freeDeliveryEnabled,
    freeDeliveryMinOrder: Math.max(0, Number(raw.freeDeliveryMinOrder ?? DEFAULT_MEMBERSHIP_RULES.freeDeliveryMinOrder)),
    memberDiscountEnabled:
      raw.memberDiscountEnabled !== undefined
        ? Boolean(raw.memberDiscountEnabled)
        : DEFAULT_MEMBERSHIP_RULES.memberDiscountEnabled,
    earlyAccessEnabled:
      raw.earlyAccessEnabled !== undefined
        ? Boolean(raw.earlyAccessEnabled)
        : DEFAULT_MEMBERSHIP_RULES.earlyAccessEnabled,
    earlyAccessHours: Math.max(0, Number(raw.earlyAccessHours ?? DEFAULT_MEMBERSHIP_RULES.earlyAccessHours)),
    memberCouponsEnabled:
      raw.memberCouponsEnabled !== undefined
        ? Boolean(raw.memberCouponsEnabled)
        : DEFAULT_MEMBERSHIP_RULES.memberCouponsEnabled,
    monthlyPrice: Math.max(1, Number(raw.monthlyPrice ?? DEFAULT_MEMBERSHIP_RULES.monthlyPrice)),
    quarterlyPrice: Math.max(1, Number(raw.quarterlyPrice ?? DEFAULT_MEMBERSHIP_RULES.quarterlyPrice)),
    annualPrice: Math.max(1, Number(raw.annualPrice ?? DEFAULT_MEMBERSHIP_RULES.annualPrice)),
  };
}

/**
 * Authoritative active check: membership benefits stop IMMEDIATELY once primeExpiresAt passes.
 */
function isMembershipActive(user, now = new Date()) {
  if (!user || user.isPrime !== true) return false;
  if (!user.primeExpiresAt) return true;
  const expMs = new Date(user.primeExpiresAt).getTime();
  if (!Number.isFinite(expMs)) return false;
  return expMs > now.getTime();
}

function getRemainingDuration(expiresAt, now = new Date()) {
  if (!expiresAt) return { years: 0, months: 0, days: 0, totalDays: 0, expired: true, label: "Not Active" };
  const expMs = new Date(expiresAt).getTime();
  const nowMs = now.getTime();
  if (!Number.isFinite(expMs) || expMs <= nowMs) {
    return { years: 0, months: 0, days: 0, totalDays: 0, expired: true, label: "Expired" };
  }
  const totalDays = Math.max(1, Math.ceil((expMs - nowMs) / (24 * 60 * 60 * 1000)));
  const years = Math.floor(totalDays / 365);
  const remAfterYears = totalDays % 365;
  const months = Math.floor(remAfterYears / 30);
  const days = remAfterYears % 30;
  const parts = [];
  if (years > 0) parts.push(`${years} ${years === 1 ? "year" : "years"}`);
  if (months > 0) parts.push(`${months} ${months === 1 ? "month" : "months"}`);
  if (days > 0 && years === 0) parts.push(`${days} ${days === 1 ? "day" : "days"}`);
  return {
    years,
    months,
    days,
    totalDays,
    expired: false,
    label: parts.join(", ") || `${totalDays} days`,
  };
}

function getSaleAccessState(settingDoc, user, now = new Date()) {
  const rules = getMembershipRules(settingDoc);
  const activeMember = isMembershipActive(user, now);
  const publicStart = settingDoc?.flashSaleStartsAt ? new Date(settingDoc.flashSaleStartsAt) : null;
  const saleEnd = settingDoc?.flashSaleEndsAt ? new Date(settingDoc.flashSaleEndsAt) : null;

  const hasValidStart = Boolean(publicStart && Number.isFinite(publicStart.getTime()));
  const earlyHours = rules.earlyAccessEnabled ? Math.max(0, Number(rules.earlyAccessHours || 0)) : 0;
  const memberStart =
    hasValidStart && earlyHours > 0
      ? new Date(publicStart.getTime() - earlyHours * 3600 * 1000)
      : publicStart;

  const nowMs = now.getTime();
  const isExpired = Boolean(saleEnd && Number.isFinite(saleEnd.getTime()) && saleEnd.getTime() <= nowMs);
  const isUpcomingForPublic = Boolean(hasValidStart && publicStart.getTime() > nowMs && !isExpired);
  const isInMemberEarlyAccess = Boolean(
    hasValidStart &&
      earlyHours > 0 &&
      !isExpired &&
      nowMs >= memberStart.getTime() &&
      nowMs < publicStart.getTime()
  );
  const isUpcomingForMembers = Boolean(
    hasValidStart && !isExpired && nowMs < memberStart.getTime()
  );

  const canAccessSaleNow =
    !isExpired &&
    (!isUpcomingForPublic || (isInMemberEarlyAccess && activeMember));

  return {
    activeMember,
    earlyAccessEnabled: rules.earlyAccessEnabled,
    earlyAccessHours: earlyHours,
    publicStartAt: hasValidStart ? publicStart.toISOString() : null,
    memberStartAt: memberStart && Number.isFinite(memberStart.getTime()) ? memberStart.toISOString() : null,
    saleEndsAt: saleEnd && Number.isFinite(saleEnd.getTime()) ? saleEnd.toISOString() : null,
    isExpired,
    isUpcomingForPublic,
    isUpcomingForMembers,
    isInMemberEarlyAccess,
    memberEarlyAccessLive: isInMemberEarlyAccess && activeMember,
    canAccessSaleNow,
  };
}

function getMemberFreeDeliveryEligibility(subtotal, user, settingDoc) {
  const rules = getMembershipRules(settingDoc);
  const active = isMembershipActive(user);
  const eligible =
    active &&
    rules.freeDeliveryEnabled &&
    Number(subtotal || 0) > 0 &&
    Number(subtotal || 0) >= Number(rules.freeDeliveryMinOrder || 0);
  return {
    isActiveMember: active,
    freeDeliveryEnabled: rules.freeDeliveryEnabled,
    freeDeliveryMinOrder: rules.freeDeliveryMinOrder,
    freeViaMembership: eligible,
  };
}

module.exports = {
  DEFAULT_MEMBERSHIP_RULES,
  getMembershipRules,
  isMembershipActive,
  getRemainingDuration,
  getSaleAccessState,
  getMemberFreeDeliveryEligibility,
};
