# Backend requests from the pilot (28 Nov 2026)

The GRAL team asked for these at the pilot. Christian added the backend side on
28 Nov 2026 (backend PR #52, migration `pilot_policy_payments_and_claim_identifiers`),
and the frontend now uses it. All money is in the policy's currency (RWF today).
Commands use the usual `{ commandId, expectedVersion, reason }` envelope.

## 1. Premium payments and instalments on a policy period: connected

Screen: policy page, Payments card.

```
GET  /api/v1/policy-periods/{periodId}/payments
  -> { periodId, currency,
       instalments: [{ number, dueDate, amount }],
       payments:    [{ id, paidOn, amount, method, reference, instalmentNumber?,
                       receipt: { fileName, documentId, version }, recordedBy, recordedAt }] }

PUT  /api/v1/policy-periods/{periodId}/instalments      (POLICY_FINANCIAL_UPDATE)
  { instalments: [{ dueDate, amount }], currency, reason }
  The amounts must add up to the period's total premium.

POST /api/v1/policy-periods/{periodId}/payments         (POLICY_PAYMENT_RECORD)
  { amount, currency, paidOn, method, reference, instalmentNumber?,
    receiptDocumentId, receiptDocumentVersion }
```

- `method`: `BANK_TRANSFER`, `MOBILE_MONEY`, `CHEQUE`, `CARD` or `CASH`.
- The frontend first uploads the receipt to the policy with classification
  `CORRESPONDENCE` and purpose `PROOF_OF_PAYMENT`, then sends its id and version.
- Recording a payment adds to the period's `amountPaid`; the policy page reloads
  its figures afterwards.
- Error codes shown in plain words: `INVALID_INSTALMENTS`,
  `POLICY_FINANCIAL_TERMS_REQUIRED`, `PAYMENT_CURRENCY_MISMATCH`, `INVALID_PAYMENT`,
  `INVALID_INSTALMENT`, `INVALID_RECEIPT_DOCUMENT`, `STALE_POLICY_FINANCIAL_VERSION`.

## 2. Skipping renewal steps and restarting a renewal: connected

Screen: renewal case, Milestones tab. The Risk and Compliance Manager decides.

```
PUT  /api/v1/renewals/{id}/not-needed     (RENEWAL_STEP_SKIP)
  { commandId, expectedVersion, reason, milestoneCodes: ["VISIT", "NOTICE", ...] }
  Replaces the set of steps not yet done that are not needed. COMPLETION cannot be skipped.

POST /api/v1/renewals/{id}/restart        (RENEWAL_RESTART)
  { commandId, expectedVersion, reason }
  Only before placement. Quotes stay; the recommendation, approval and acceptance are cleared.
```

- A step marked not needed comes back as `NOT_NEEDED`, and as `SKIPPED` once the
  renewal reaches it.
- The buttons follow the renewal's `availableActions` (`SET_NOT_NEEDED`, `RESTART`),
  so Restart is hidden after placement.
- Still to come: a default set of steps per client type (for example individuals).
  For now it is chosen one renewal at a time.

## 3. Reimbursement number on Life and Medical claims: connected

- `reimbursementNumber` (up to 60 characters) is sent on `POST /api/v1/claims`
  and read back from the claim view.

## 4. Endorsement number

No backend change. It is saved at the start of the change reason (for example
`Endorsement END-02: two vehicles added`). A separate field on the policy
movement would be better later.

## 5. Reports

No backend change. The period filter, the split by Medical, Life and Non-life, the
Outstanding payments report and the Excel and CSV downloads all work from the
policy data already returned.

## Also in backend PR #52

Renewal recommendations must now list the quotes compared (`comparedQuotes`).
The frontend already sends them.
