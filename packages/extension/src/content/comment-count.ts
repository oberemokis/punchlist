// The comment count on the bar in Russian, with the plural form the number needs (P-ACT-5).
const PLURAL_RULES = new Intl.PluralRules("ru");

const FORMS: Readonly<Record<Intl.LDMLPluralRule, string>> = {
  zero: "комментариев",
  one: "комментарий",
  two: "комментария",
  few: "комментария",
  many: "комментариев",
  other: "комментария",
};

export function commentCount(count: number): string {
  return `${count} ${FORMS[PLURAL_RULES.select(count)]}`;
}
