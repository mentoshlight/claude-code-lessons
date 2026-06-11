# Adding Transactions Breaks Test Mocks That Lack a `db` Property

## The gotcha

Adding MongoDB transaction support to a service method means calling
`this.model.db.startSession()`. In unit tests, the model is a mock object —
and mock models do not have a `db` property. The moment the service runs, the
test fails with:

```
TypeError: Cannot read properties of undefined (reading 'startSession')
```

Worse, the failure cascades: once a session exists, query calls change shape.
Methods that previously resolved a plain value now have a `.session(session)`
chained onto them, or take a `{ session }` option. Mocks that returned a bare
value no longer match the real call signature.

## What to mock

When a method gains transactions, the test doubles have to grow to match.

```typescript
const mockSession = {
  startTransaction: jest.fn(),
  commitTransaction: jest.fn().mockResolvedValue(undefined),
  abortTransaction: jest.fn().mockResolvedValue(undefined),
  endSession: jest.fn(),
};

// On the model that initiates the session:
db: { startSession: jest.fn().mockResolvedValue(mockSession) }
```

Then fix every query the method now runs inside the transaction:

- `.session()` chaining on `deleteMany` and `findByIdAndDelete` — the mock must
  return `{ session: jest.fn().mockResolvedValue({}) }` instead of a bare
  `mockResolvedValue({})`.
- `{ session }` as an options argument on `findByIdAndUpdate` and `create` —
  the mock just needs to accept and ignore the extra arg, but verify your
  assertions still match the new call signature.

## The rule

When you add transactions to a service method, update that method's test mocks
**in the same commit**. Before claiming done, walk the method and confirm:

1. The model that opens the session has a mocked `db.startSession`.
2. Every `.session()`-chained call (`deleteMany`, `findByIdAndDelete`) returns a
   chainable mock, not a bare resolved value.
3. Every call taking a `{ session }` option (`findByIdAndUpdate`, `create`) is
   still matched by its mock and assertions.

## The general principle

This is not really about MongoDB sessions. **Any time you add a new
infrastructure capability — transactions, sessions, a newly injected dependency,
a client that wasn't there before — the test doubles must grow with it.** A
mock is a frozen snapshot of an interface; the moment the real interface gains a
surface (a new property, a new chained method, a new argument shape), every mock
standing in for it is silently out of date until you update it. Treat "I added a
capability to the code" and "I extended the mocks that fake that capability" as a
single, atomic change.
