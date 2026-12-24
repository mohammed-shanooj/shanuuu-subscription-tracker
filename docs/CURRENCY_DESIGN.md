# Currency-safe subscription totals

Related: #12 and #13. Proposed design, not implemented.

Store an explicit ISO 4217 currency code with each amount. Preserve original currency and use decimal-safe arithmetic. Group totals by currency unless a conversion rate, source and effective date are available. Never silently assume that USD and INR amounts can be added.

Acceptance examples:
- INR 100 plus INR 200 yields INR 300.
- USD 10 plus INR 100 yields two separate totals without conversion.
- Missing currency on legacy records requires explicit resolution before aggregation.
- Zero-cost plans contribute zero; lifetime payments are not recurring charges.

Migration must preserve original records and be tested on a disposable backup before release.
