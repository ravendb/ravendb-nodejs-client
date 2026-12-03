# Node.js client for RavenDB NoSQL Database

[![NPM](https://nodei.co/npm/ravendb.png?compact=true)](https://nodei.co/npm/ravendb/)

[![build status](https://github.com/ravendb/ravendb-nodejs-client/actions/workflows/RavenClient.yml/badge.svg)](https://github.com/ravendb/ravendb-nodejs-client/actions/workflows/RavenClient.yml) [![Known Vulnerabilities](https://snyk.io/test/github/ravendb/ravendb-nodejs-client/badge.svg)](https://snyk.io/test/github/ravendb/ravendb-nodejs-client)

## Installation

```bash
npm install --save ravendb
```

Requires Node.js 22.15.0 or newer.

## Releases

* [Click here](https://github.com/ravendb/ravendb-nodejs-client/releases) to view all Releases and Changelog.

## Documentation

* This readme provides short examples for the following:  
   [Getting started](#getting-started),  
   [Asynchronous call types](#supported-asynchronous-call-types),  
   [Crud example](#crud-example),  
   [Query documents](#query-documents),  
   [Ai agents](#ai-agents),  
   [Attachments](#attachments),  
   [Remote Attachments](#remote-attachments),  
   [Time series](#timeseries),  
   [Bulk insert](#bulk-insert),  
   [Changes API](#changes-api),  
   [Aggressive caching](#aggressive-caching),  
   [Streaming](#streaming),  
   [Revisions](#revisions),  
   [Suggestions](#suggestions),  
   [Vector Search](#vector-search),  
   [Embeddings Generation](#embeddings-generation),  
   [GenAI](#genai),  
   [CDC Sink](#cdc-sink),  
   [Server logs configuration](#server-logs-configuration),  
   [Schema Validation](#schema-validation),  
   [Patching](#advanced-patching),  
   [Subscriptions](#subscriptions),  
   [Using object literals](#using-object-literals-for-entities),  
   [Using classes](#using-classes-for-entities),  
   [Typescript usage](#usage-with-typescript),  
   [Working with secure server](#working-with-a-secure-server),  
   [HTTP compression](#http-compression),  
   [Building & running tests](#building)  

* For more information go to the online [RavenDB Documentation](https://ravendb.net/docs/article-page/latest/nodejs/client-api/what-is-a-document-store).

## Getting started

1. Require the `DocumentStore` class from the ravendb package
```javascript
const { DocumentStore } = require('ravendb');
```
or (using ES6 / Typescript imports)
```javascript
import { DocumentStore } from 'ravendb';
```

2. Initialize the document store (you should have a single DocumentStore instance per application)
```javascript
const store = new DocumentStore('http://live-test.ravendb.net', 'databaseName');
store.initialize();
```

3. Open a session
```javascript
const session = store.openSession();
```

4. Call `saveChanges()` when you're done
```javascript
session
 .load('users/1-A') // Load document
 .then((user) => {
   user.password = PBKDF2('new password'); // Update data 
 })
 .then(() => session.saveChanges()) // Save changes
 .then(() => {
     // Data is now persisted
     // You can proceed e.g. finish web request
  });
```

5. When you have finished using the session and the document store objects,  
make sure to dispose of them properly to free up resources:  
```javascript
session.dispose();
store.dispose();
```

## Supported asynchronous call types

Most methods on the session object are asynchronous and return a Promise.  
Either use `async & await` or `.then()` with callback functions.

1. async / await
```javascript
const session = store.openSession();
let user = await session.load('users/1-A');
user.password = PBKDF2('new password');
await session.saveChanges();
```

2. .then & callback functions
```javascript
session.load('Users/1-A')
    .then((user) => {
        user.password = PBKDF2('new password');
    })
    .then(() => session.saveChanges())
    .then(() => {
        // here session is complete
    });
```

>##### Related tests:
> <small>[async and await](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L55)</small>  
> <small>[then and callbacks](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L72)</small>

## CRUD example

### Store documents

```javascript
let product = {
    id: null,
    title: 'iPhone X',
    price: 999.99,
    currency: 'USD',
    storage: 64,
    manufacturer: 'Apple',
    in_stock: true,
    last_update: new Date('2017-10-01T00:00:00')
};

await session.store(product, 'products/1-A');
console.log(product.id); // products/1-A
await session.saveChanges();
```

>##### Related tests:
> <small>[store()](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/SessionApiTests.ts#L21)</small>  
> <small>[ID generation - session.store()](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/IdGeneration.ts#L9)</small>  
> <small>[store document with @metadata](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Issues/RDBC_213.ts#L16)</small>  
> <small>[storing docs with same ID in same session should throw](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/TrackEntityTest.ts#L62)</small>

### Load documents

```javascript
const product = await session.load('products/1-A');
console.log(product.title); // iPhone X
console.log(product.id);    // products/1-A
```

> ##### Related tests:
> <small>[load()](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/SessionApiTests.ts#L64)</small>

### Load documents with include

```javascript
// users/1
// {
//      "name": "John",
//      "kids": ["users/2", "users/3"]
// }

const session = store.openSession();
const user1 = await session
    .include("kids")
    .load("users/1");
    // Document users/1 and all docs referenced in "kids"
    // will be fetched from the server in a single request.

const user2 = await session.load("users/2"); // this won't call server again

assert.ok(user1);
assert.ok(user2);
assert.equal(session.advanced.numberOfRequests, 1);
```

>##### Related tests:
> <small>[can load with includes](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/Documents/LoadTest.ts#L29)</small>  
> <small>[loading data with include](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L128)</small>  
> <small>[loading data with passing includes](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L148)</small>

### Update documents

```javascript
let product = await session.load('products/1-A');
product.in_stock = false;
product.last_update = new Date();
await session.saveChanges();
// ...
product = await session.load('products/1-A');
console.log(product.in_stock);    // false
console.log(product.last_update); // the current date
```

>##### Related tests:
> <small>[update document](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L170)</small>  
> <small>[update document metadata](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Issues/RDBC_213.ts#L35)</small>

### Delete documents

1. Using entity
```javascript
let product = await session.load('products/1-A');
await session.delete(product);
await session.saveChanges();

product = await session.load('products/1-A');
console.log(product); // null
```

2. Using document ID
```javascript
await session.delete('products/1-A');
```

>##### Related tests:
> <small>[delete doc by entity](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/DeleteTest.ts#L20)</small>  
> <small>[delete doc by ID](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/DeleteTest.ts#L38)</small>  
> <small>[onBeforeDelete is called before delete by ID](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/Issues/RavenDB_15492.ts#L16)</small>  
> <small>[cannot delete untracked entity](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/TrackEntityTest.ts#L20)</small>  
> <small>[loading deleted doc returns null](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/TrackEntityTest.ts#L32)</small>

### Register a concurrency check

```javascript
// Capture the change vector of a document in one session
const readSession = store.openSession();
const order = await readSession.load('orders/1-A');
const changeVector = readSession.advanced.getChangeVectorFor(order);

// Later, in another session, make the save depend on that document being unchanged
const session = store.openSession();
const invoice = await session.load('invoices/1-A');
invoice.status = 'Approved';
// No request is sent here, the check runs with the next saveChanges()
session.advanced.registerForConcurrencyCheck('orders/1-A', changeVector);
// Throws ConcurrencyException and saves nothing if 'orders/1-A' was modified meanwhile
await session.saveChanges();

// An empty string asserts that the document does not exist, null cancels the check
session.advanced.registerForConcurrencyCheck('orders/2-A', '');
```

## Query documents

1. Use `query()` session method:  

Query by collection:  
```javascript
const query = session.query({ collection: 'products' });
```
Query by index name:  
```javascript
const query = session.query({ indexName: 'productsByCategory' });
```
Query by index:  
```javascript
const query = session.query(Product, Product_ByName);
```
Query by entity type:  
```javascript
import { User } from "./models";
const query = session.query(User);
```

2. Build up the query - apply search conditions, set ordering, etc.  
   Query supports chaining calls:
```javascript
query
    .waitForNonStaleResults()
    .usingDefaultOperator('AND')
    .whereEquals('manufacturer', 'Apple')
    .whereEquals('in_stock', true)
    .whereBetween('last_update', new Date('2022-11-01T00:00:00'), new Date())
    .orderBy('price');
```

3. Execute the query to get results:
```javascript
const results = await query.all(); // get all results
// ...
const firstResult = await query.first(); // gets first result
// ...
const single = await query.single();  // gets single result 
```

### Query methods overview

#### selectFields() - projections using a single field
```javascript
// RQL
// from users select name

// Query
const userNames = await session.query({ collection: "users" })
    .selectFields("name")
    .all();

// Sample results
// John, Stefanie, Thomas
```

>##### Related tests:
> <small>[projections single field](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L341)</small>  
> <small>[query single property](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/QueryTest.ts#L231)</small>  
> <small>[retrieve camel case with projection](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/CustomKeyCaseConventionsTests.ts#L288)</small>  
> <small>[can_project_id_field](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/Issues/RavenDB_14811.ts#L58)</small>  

#### selectFields() - projections using multiple fields
```javascript
// RQL
// from users select name, age

// Query
await session.query({ collection: "users" })
    .selectFields([ "name", "age" ])
    .all();

// Sample results
// [ { name: 'John', age: 30 },
//   { name: 'Stefanie', age: 25 },
//   { name: 'Thomas', age: 25 } ]
```

>##### Related tests:
> <small>[projections multiple fields](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L349)</small>  
> <small>[query with projection](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/QueryTest.ts#L318)</small>  
> <small>[retrieve camel case with projection](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/CustomKeyCaseConventionsTests.ts#L288)</small>  
> <small>[can_project_id_field](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/Issues/RavenDB_14811.ts#L58)</small>  

#### distinct()
```javascript
// RQL
// from users select distinct age

// Query
await session.query({ collection: "users" })
    .selectFields("age")
    .distinct()
    .all();

// Sample results
// [ 30, 25 ]
```

>##### Related tests:
> <small>[distinct](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L360)</small>  
> <small>[query distinct](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/QueryTest.ts#L350)</small>

#### whereEquals() / whereNotEquals()
```javascript
// RQL
// from users where age = 30 

// Query
await session.query({ collection: "users" })
    .whereEquals("age", 30)
    .all();

// Saple results
// [ User {
//    name: 'John',
//    age: 30,
//    kids: [...],
//    registeredAt: 2017-11-10T23:00:00.000Z } ]
```

>##### Related tests:
> <small>[where equals](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L369)</small>  
> <small>[where not equals](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/QueryTest.ts#L451)</small>

#### whereIn()
```javascript
// RQL
// from users where name in ("John", "Thomas")

// Query
await session.query({ collection: "users" })
    .whereIn("name", ["John", "Thomas"])
    .all();

// Sample results
// [ User {
//     name: 'John',
//     age: 30,
//     registeredAt: 2017-11-10T23:00:00.000Z,
//     kids: [...],
//     id: 'users/1-A' },
//   User {
//     name: 'Thomas',
//     age: 25,
//     registeredAt: 2016-04-24T22:00:00.000Z,
//     id: 'users/3-A' } ]
```

>##### Related tests:
> <small>[where in](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L377)</small>  
> <small>[query with where in](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/QueryTest.ts#L256)</small>


#### whereStartsWith() / whereEndsWith()
```javascript
// RQL
// from users where startsWith(name, 'J')

// Query
await session.query({ collection: "users" })
    .whereStartsWith("name", "J")
    .all();

// Sample results
// [ User {
//    name: 'John',
//    age: 30,
//    kids: [...],
//    registeredAt: 2017-11-10T23:00:00.000Z } ]
```

>##### Related tests:
> <small>[query with where clause](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/QueryTest.ts#L148)</small>

#### whereBetween()
```javascript
// RQL
// from users where registeredAt between '2016-01-01' and '2017-01-01'

// Query
await session.query({ collection: "users" })
    .whereBetween("registeredAt", new Date(2016, 0, 1), new Date(2017, 0, 1))
    .all();

// Sample results
// [ User {
//     name: 'Thomas',
//     age: 25,
//     registeredAt: 2016-04-24T22:00:00.000Z,
//     id: 'users/3-A' } ]
```

>##### Related tests:
> <small>[where between](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L385)</small>  
> <small>[query with where between](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/QueryTest.ts#L265)</small>

#### whereGreaterThan() / whereGreaterThanOrEqual() / whereLessThan() / whereLessThanOrEqual()
```javascript
// RQL
// from users where age > 29

// Query
await session.query({ collection: "users" })
    .whereGreaterThan("age", 29)
    .all();

// Sample results
// [ User {
//   name: 'John',
//   age: 30,
//   registeredAt: 2017-11-10T23:00:00.000Z,
//   kids: [...],
//   id: 'users/1-A' } ]
```

>##### Related tests:
> <small>[where greater than](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L393)</small>  
> <small>[query with where less than](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/QueryTest.ts#L275)</small>  
> <small>[query with where less than or equal](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/QueryTest.ts#L285)</small>  
> <small>[query with where greater than](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/QueryTest.ts#L294)</small>  
> <small>[query with where greater than or equal](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/QueryTest.ts#L304)</small>  

#### whereExists()
Checks if the field exists.
```javascript
// RQL
// from users where exists("age")

// Query
await session.query({ collection: "users" })
    .whereExists("kids")
    .all();

// Sample results
// [ User {
//   name: 'John',
//   age: 30,
//   registeredAt: 2017-11-10T23:00:00.000Z,
//   kids: [...],
//   id: 'users/1-A' } ]
```

>##### Related tests:
> <small>[where exists](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L401)</small>  
> <small>[query where exists](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/QueryTest.ts#L503)</small>

#### containsAny() / containsAll()
```javascript
// RQL
// from users where kids in ('Mara')

// Query
await session.query({ collection: "users" })
    .containsAll("kids", ["Mara", "Dmitri"])
    .all();

// Sample results
// [ User {
//   name: 'John',
//   age: 30,
//   registeredAt: 2017-11-10T23:00:00.000Z,
//   kids: ["Dmitri", "Mara"]
//   id: 'users/1-A' } ]
```

>##### Related tests:
> <small>[where contains any](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L409)</small>  
> <small>[queries with contains](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/ContainsTest.ts#L19)</small>

#### search()
Perform full-text search.
```javascript
// RQL
// from users where search(kids, 'Mara')

// Query
await session.query({ collection: "users" })
    .search("kids", "Mara Dmitri")
    .all();

// Sample results
// [ User {
//   name: 'John',
//   age: 30,
//   registeredAt: 2017-11-10T23:00:00.000Z,
//   kids: ["Dmitri", "Mara"]
//   id: 'users/1-A' } ]
```

>##### Related tests:
> <small>[search()](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L417)</small>  
> <small>[query search with or](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/QueryTest.ts#L362)</small>  
> <small>[query_CreateClausesForQueryDynamicallyWithOnBeforeQueryEvent](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/QueryTest.ts#L30)</small>  

#### openSubclause() / closeSubclause()
```javascript
// RQL
// from users where exists(kids) or (age = 25 and name != Thomas)

// Query
await session.query({ collection: "users" })
    .whereExists("kids")
    .orElse()
    .openSubclause()
        .whereEquals("age", 25)
        .whereNotEquals("name", "Thomas")
    .closeSubclause()
    .all();

// Sample results
// [ User {
//     name: 'John',
//     age: 30,
//     registeredAt: 2017-11-10T23:00:00.000Z,
//     kids: ["Dmitri", "Mara"]
//     id: 'users/1-A' },
//   User {
//     name: 'Stefanie',
//     age: 25,
//     registeredAt: 2015-07-29T22:00:00.000Z,
//     id: 'users/2-A' } ]
```

>##### Related tests:
> <small>[subclause](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L425)</small>  
> <small>[working with subclause](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/Issues/RavenDB_5669.ts#L40)</small>

#### not()
```javascript
// RQL
// from users where age != 25

// Query
await session.query({ collection: "users" })
    .not()
    .whereEquals("age", 25)
    .all();

// Sample results
// [ User {
//   name: 'John',
//   age: 30,
//   registeredAt: 2017-11-10T23:00:00.000Z,
//   kids: ["Dmitri", "Mara"]
//   id: 'users/1-A' } ]
```

>##### Related tests:
> <small>[not()](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L438)</small>  
> <small>[query where not](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/QueryTest.ts#L451)</small>

#### orElse() / andAlso()
```javascript
// RQL
// from users where exists(kids) or age < 30

// Query
await session.query({ collection: "users" })
    .whereExists("kids")
    .orElse()
    .whereLessThan("age", 30)
    .all();

// Sample results
//  [ User {
//     name: 'John',
//     age: 30,
//     registeredAt: 2017-11-10T23:00:00.000Z,
//     kids: [ 'Dmitri', 'Mara' ],
//     id: 'users/1-A' },
//   User {
//     name: 'Thomas',
//     age: 25,
//     registeredAt: 2016-04-24T22:00:00.000Z,
//     id: 'users/3-A' },
//   User {
//     name: 'Stefanie',
//     age: 25,
//     registeredAt: 2015-07-29T22:00:00.000Z,
//     id: 'users/2-A' } ]
```

>##### Related tests:
> <small>[orElse](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L447)</small>  
> <small>[working with subclause](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/Issues/RavenDB_5669.ts#L40)</small>

#### usingDefaultOperator()
If neither `andAlso()` nor `orElse()` is called then the default operator between the query filtering conditions will be `AND` .  
You can override that with `usingDefaultOperator` which must be called before any other where conditions.
```javascript
// RQL
// from users where exists(kids) or age < 29

// Query
await session.query({ collection: "users" })
    .usingDefaultOperator("OR") // override the default 'AND' operator
    .whereExists("kids")
    .whereLessThan("age", 29)
    .all();

// Sample results
//  [ User {
//     name: 'John',
//     age: 30,
//     registeredAt: 2017-11-10T23:00:00.000Z,
//     kids: [ 'Dmitri', 'Mara' ],
//     id: 'users/1-A' },
//   User {
//     name: 'Thomas',
//     age: 25,
//     registeredAt: 2016-04-24T22:00:00.000Z,
//     id: 'users/3-A' },
//   User {
//     name: 'Stefanie',
//     age: 25,
//     registeredAt: 2015-07-29T22:00:00.000Z,
//     id: 'users/2-A' } ]
```

>##### Related tests:
> <small>[set default operator](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L457)</small>  
> <small>[AND is used when default operator is not set](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Issues/RDBC_649.ts#L36)</small>  
> <small>[set default operator to OR](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Issues/RDBC_649.ts#L45)</small>  

#### orderBy() / orderByDesc() / orderByScore() / randomOrdering()
```javascript
// RQL
// from users order by age

// Query
await session.query({ collection: "users" })
    .orderBy("age")
    .all();

// Sample results
// [ User {
//     name: 'Stefanie',
//     age: 25,
//     registeredAt: 2015-07-29T22:00:00.000Z,
//     id: 'users/2-A' },
//   User {
//     name: 'Thomas',
//     age: 25,
//     registeredAt: 2016-04-24T22:00:00.000Z,
//     id: 'users/3-A' },
//   User {
//     name: 'John',
//     age: 30,
//     registeredAt: 2017-11-10T23:00:00.000Z,
//     kids: [ 'Dmitri', 'Mara' ],
//     id: 'users/1-A' } ]
```

>##### Related tests:
> <small>[orderBy()](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L467)</small>  
> <small>[orderByDesc()](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L477)</small>  
> <small>[query random order](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/QueryTest.ts#L451)</small>  
> <small>[order by AlphaNumeric](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/QueryTest.ts#L548)</small>  
> <small>[query with boost - order by score](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/QueryTest.ts#L517)</small>

#### take()
Limit the number of query results.
```javascript
// RQL
// from users order by age

// Query
await session.query({ collection: "users" })
    .orderBy("age") 
    .take(2) // only the first 2 entries will be returned
    .all();

// Sample results
// [ User {
//     name: 'Stefanie',
//     age: 25,
//     registeredAt: 2015-07-29T22:00:00.000Z,
//     id: 'users/2-A' },
//   User {
//     name: 'Thomas',
//     age: 25,
//     registeredAt: 2016-04-24T22:00:00.000Z,
//     id: 'users/3-A' } ]
```

>##### Related tests:
> <small>[take()](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L487)</small>  
> <small>[query skip take](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/QueryTest.ts#L385)</small>  
> <small>[canUseOffsetWithCollectionQuery](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/Issues/RavenDB_17551.ts#L17)</small>

#### skip()
Skip a specified number of results from the start.
```javascript
// RQL
// from users order by age

// Query
await session.query({ collection: "users" })
    .orderBy("age") 
    .take(1) // return only 1 result
    .skip(1) // skip the first result, return the second result
    .all();

// Sample results
// [ User {
//     name: 'Thomas',
//     age: 25,
//     registeredAt: 2016-04-24T22:00:00.000Z,
//     id: 'users/3-A' } ]
```

>##### Related tests:
> <small>[skip()](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L496)</small>  
> <small>[query skip take](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/QueryTest.ts#L385)</small>  
> <small>[canUseOffsetWithCollectionQuery](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/Issues/RavenDB_17551.ts#L17)</small>  

#### Getting query statistics
Use the `statistics()` method to obtain query statistics.  
```javascript
// Query
let stats: QueryStatistics;
const results = await session.query({ collection: "users" })
    .whereGreaterThan("age", 29)
    .statistics(s => stats = s)
    .all();

// Sample results
// QueryStatistics {
//   isStale: false,
//   durationInMs: 744,
//   totalResults: 1,
//   skippedResults: 0,
//   timestamp: 2018-09-24T05:34:15.260Z,
//   indexName: 'Auto/users/Byage',
//   indexTimestamp: 2018-09-24T05:34:15.260Z,
//   lastQueryTime: 2018-09-24T05:34:15.260Z,
//   resultEtag: 8426908718162809000 }
```

>##### Related tests:
> <small>[can get stats](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L506)</small>  

#### all() / first() / single() / count()
`all()` - returns all results

`first()` - first result only

`single()` - first result, throws error if there's more entries

`count()` - returns the number of entries in the results (not affected by `take()`)

>##### Related tests:
> <small>[query first and single](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/QueryTest.ts#L467)</small>  
> <small>[query count](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/QueryTest.ts#L834)</small>

## Ai agents

#### Create an AI agent
```javascript
const agentConfiguration = {
    name: "ravendb-ai-agent",
    connectionStringName: "<Your connection string name>",
    systemPrompt: `
        You work for a human experience manager.
        The manager uses your services to find which employee earned the largest profit
        for the company and suggest a reward for this employee.
        The manager provides you with the name of a country, or with the word "everything"
        to indicate all countries.

        Steps:
        1. Use a query tool to load all orders sent to the selected country (or all countries).
        2. Calculate which employee made the largest profit.
        3. Use a query tool to learn in what region the employee lives.
        4. Find suitable vacation sites or other rewards based on the employee's region.
        5. Use an action tool to store the employee's ID, profit, and reward suggestions in the database.

        When you're done, return these details in your answer to the user as well.
    `,
    sampleObject: JSON.stringify({
        employeeID: "the ID of the employee that made the largest profit",
        profit: "the profit the employee made",
        suggestedReward: "your suggestions for a reward"
    }),
    parameters: [
        {
            name: "country",
            description: "A specific country that orders were shipped to, or 'everywhere' to look at all countries"
        }
    ],
    maxModelIterationsPerCall: 3,
    chatTrimming: {
        tokens: {
            maxTokensBeforeSummarization: 32768,
            maxTokensAfterSummarization: 1024
        }
    },
    // Queries the agent can use
    queries: [
        {
            name: "retrieve-orders-sent-to-a-specific-country",
            description: "Retrieve all orders sent to a specific country",
            query: "from Orders as O where O.ShipTo.Country == $country select O.Employee, O.Lines.Quantity",
            parametersSampleObject: "{}"
        },
        {
            name: "retrieve-performer-living-region",
            description: "Retrieve an employee's country, city, and region by employee ID",
            query: "from Employees as E where id() == $employeeId select E.Address.Country, E.Address.City, E.Address.Region",
            parametersSampleObject: "{ \"employeeId\": \"embed the employee's ID here\" }"
        }
    ],
    // Actions the agent can perform
    actions: [
        {
            name: "store-performer-details",
            description: "Store the employee ID, profit, and suggested reward in the database.",
            parametersSampleObject: "{ \"employeeID\": \"embed the employee's ID here\", \"profit\": \"embed the employee's profit here\", \"suggestedReward\": \"embed your suggestions for a reward here\" }"
        }
    ]
};

const agent = await store.ai.createAgent(agentConfiguration);
```

>##### Related tests:
> <small>[create an agent](https://github.com/ravendb/ravendb-nodejs-client/blob/f6a223593d16028f8207d0c3da1808744fe47323/test/Ported/Documents/Operations/AiAgentTest.ts#L22-L66)</small>  
> <small>[update an agent](https://github.com/ravendb/ravendb-nodejs-client/blob/f6a223593d16028f8207d0c3da1808744fe47323/test/Ported/Documents/Operations/AiAgentTest.ts#L68-L101)</small>  


#### Run a Conversation with Tools
```javascript
const chat = store.ai.conversation(agent.identifier, "Performers/", {
    parameters: {
        country: "France"
    }
});

// Register handler for action tool: "store-performer-details"
chat.handle("store-performer-details", async (req, performer) => {
    const session = store.openSession();
    const rewarded = new Performer(performer.employeeID, performer.profit, performer.suggestedReward);

    await session.store(rewarded);
    await session.saveChanges();
    session.dispose();

    return "done"; // return indication that the action succeeded
});

// Ask the agent to suggest a reward
chat.setUserPrompt("send a few suggestions to reward the employee that made the largest profit");

// Run the conversation
const llmResponse = await chat.run();

console.log("Agent response:", llmResponse);

if (llmResponse.status === "Done") console.log("Conversation finished.")
```

#### Stream a Conversation Response
Stream the agent's response in real-time to provide immediate feedback to users.

```javascript
const chat = store.ai.conversation(agent.identifier, "Performers/", {
    parameters: {country: "France"}
});

// Register action handler
chat.handle("store-performer-details", async (req, performer) => {
    const session = store.openSession();
    await session.store(performer);
    await session.saveChanges();
    session.dispose();
    return {success: true};
});

chat.setUserPrompt("Find the employee with largest profit and suggest rewards");

// Stream the "suggestedReward" property
let chunkedText = "";
const answer = await chat.stream("suggestedReward", async (chunk) => {
    // Called for each streamed chunk
    chunkedText += chunk;
});

console.log("chunkedText", chunkedText);

console.log("Final answer:", answer);
```

#### Get a plain text answer (no output schema)
Skip the agent's output schema for a single turn and get the model's answer as free-form text.

```javascript
const chat = store.ai.conversation(agent.identifier, "Performers/", {
    parameters: {country: "France"}
});

chat.setUserPrompt("Summarize the top performer in two sentences");

// noSchema: the answer is a plain string instead of an object shaped by the agent's schema
const { answer } = await chat.run({ noSchema: true });
console.log(answer); // "The employee with the largest profit is ..."

// Stream the raw text as it is generated
chat.setUserPrompt("Now do the same for Germany");
await chat.stream(chunk => process.stdout.write(chunk));
```

#### Override the output schema for one turn
Replace the agent's default output schema for a single turn with a sample object or an explicit JSON schema.
The agent-level schema is used again on the next turn.

```javascript
// Derive the schema from a sample object
chat.setUserPrompt("Give me a one line summary of the top performer");
const summary = await chat.runWithSchema({
    employeeID: "the ID of the top performer",
    oneLineSummary: "one sentence about the performer"
});
console.log(summary.answer.oneLineSummary);

// Or pass an explicit schema: the OpenAI-style wrapper { name, strict, schema } as a JSON string
// (a bare JSON schema is not accepted by the model endpoint)
chat.setUserPrompt("Rate the top performer from 1 to 10");
const rated = await chat.runWithSchema(JSON.stringify({
    name: "performer_rating",
    strict: true,
    schema: {
        type: "object",
        properties: { score: { type: "number" } },
        required: ["score"],
        additionalProperties: false
    }
}));
console.log(rated.answer.score); // 8

// The same overrides work with streaming (the streamed property must exist in the override)
chat.setUserPrompt("Give me a one line summary of the top performer");
await chat.streamWithSchema("oneLineSummary", chunk => process.stdout.write(chunk), {
    employeeID: "the ID of the top performer",
    oneLineSummary: "one sentence about the performer"
});
```

#### Read conversation messages
Read back the messages of a stored conversation, with optional paging and detail filtering.

```javascript
// Read the most recent messages of a conversation
// (returns null when the conversation does not exist)
const result = await store.ai.getConversationMessages("chats/1");
// Messages are in chronological order (oldest first)
for (const message of result.messages) {
    console.log(message.role, message.content, message.timestamp);
}

// Page backward (e.g. scrolling up in a chat UI) and include tool calls
const olderPage = await store.ai.getConversationMessages({
    conversationId: "chats/1",
    before: result.messages[0].timestamp,  // exclusive upper bound
    pageSize: 50,
    detailLevel: "Detailed"                // "Simple" (default) | "Detailed" | "Full"
});
console.log(olderPage.hasMoreMessages);    // true when older messages exist
```

## Attachments

#### Store attachments
```javascript
const doc = new User({ name: "John" });

// Store a dcoument, the entity will be tracked.
await session.store(doc);

// Get read stream or buffer to store
const fileStream = fs.createReadStream("../photo.png");

// Store attachment using entity
session.advanced.attachments.store(doc, "photo.png", fileStream, "image/png");

// OR store attachment using document ID
session.advanced.attachments.store(doc.id, "photo.png", fileStream, "image/png");

// Persist all changes
await session.saveChanges();
```

>##### Related tests:
> <small>[store attachment](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L203)</small>  
> <small>[can put attachments](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/Attachments/AttachmentsSessionTest.ts#L26)</small>  
> <small>[checkIfHasChangesIsTrueAfterAddingAttachment](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/Issues/RavenDB_16985.ts#L17)</small>  
> <small>[store many attachments and docs with bulk insert](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/Attachments/BulkInsertAttachmentsTest.ts#L105)</small>

#### Get attachments
```javascript
// Get an attachment
const attachment = await session.advanced.attachments.get(documentId, "photo.png")

// Attachment.details contains information about the attachment:
//     { 
//       name: 'photo.png',
//       documentId: 'users/1-A',
//       contentType: 'image/png',
//       hash: 'MvUEcrFHSVDts5ZQv2bQ3r9RwtynqnyJzIbNYzu1ZXk=',
//       changeVector: '"A:3-K5TR36dafUC98AItzIa6ow"',
//       size: 4579 
//     }

// Attachment.data is a Readable. See https://nodejs.org/api/stream.html#class-streamreadable
attachment.data
    .pipe(fs.createWriteStream("photo.png"))
    .on("finish", () => next());
```

>##### Related tests:
> <small>[get attachment](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L241)</small>  
> <small>[can get & delete attachments](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/Attachments/AttachmentsSessionTest.ts#L133)</small>

#### Get many attachments in a single request
```javascript
const attachments = await session.advanced.attachments.get([
    new AttachmentRequest("users/1-A", "photo.png"),
    new AttachmentRequest("users/2-A", "cv.pdf")
]);

// Missing attachments are skipped. Each attachment's data stream
// is valid only until the next attachment is requested.
for await (const { details, data } of attachments) {
    await pipeline(data, fs.createWriteStream(details.name));
}
```

#### Check if attachment exists
```javascript
await session.advanced.attachments.exists(doc.id, "photo.png");
// true

await session.advanced.attachments.exists(doc.id, "not_there.avi");
// false
```

>##### Related tests:
> <small>[attachment exists](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L258)</small>  
> <small>[attachment exists 2](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/Attachments/AttachmentsSessionTest.ts#L316)</small>

#### Get attachment names
```javascript
// Use a loaded entity to determine attachments' names
await session.advanced.attachments.getNames(doc);

// Sample results:
// [ { name: 'photo.png',
//     hash: 'MvUEcrFHSVDts5ZQv2bQ3r9RwtynqnyJzIbNYzu1ZXk=',
//     contentType: 'image/png',
//     size: 4579 } ]
```
>##### Related tests:
> <small>[get attachment names](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L266)</small>  
> <small>[get attachment names 2](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/Attachments/AttachmentsSessionTest.ts#L288)</small>

## Remote Attachments

Store attachments in external cloud storage (S3, Azure) while keeping document metadata in RavenDB.

#### Configure remote attachments with S3

```javascript
// Create remote attachments configuration for S3
const configuration = new RemoteAttachmentsConfiguration();
const destination = new RemoteAttachmentsDestinationConfiguration();
destination.disabled = false;

const s3Settings = new RemoteAttachmentsS3Settings();
s3Settings.bucketName = "my-bucket";
s3Settings.awsAccessKey = "your-access-key";
s3Settings.awsSecretKey = "your-secret-key";
s3Settings.awsRegionName = "us-east-1";
s3Settings.remoteFolderName = "production/attachments/2024";  // Optional
destination.s3Settings = s3Settings;

configuration.destinations["S3-Backup"] = destination;

await store.maintenance.send(new ConfigureRemoteAttachmentsOperation(configuration));
```

#### Configure remote attachments with Azure

```javascript
// Create remote attachments configuration for Azure Blob Storage
const configuration = new RemoteAttachmentsConfiguration();
const destination = new RemoteAttachmentsDestinationConfiguration();
destination.disabled = false;

const azureSettings = new RemoteAttachmentsAzureSettings();
azureSettings.storageContainer = "attachments-container";
azureSettings.accountName = "mystorageaccount";
azureSettings.accountKey = "your-account-key";
destination.azureSettings = azureSettings;

configuration.destinations["Azure-Archive"] = destination;

await store.maintenance.send(new ConfigureRemoteAttachmentsOperation(configuration));
```

#### Configure multiple destinations

```javascript
// Configure both S3 and Azure destinations
const configuration = new RemoteAttachmentsConfiguration();

// S3 destination
const s3Destination = new RemoteAttachmentsDestinationConfiguration();
s3Destination.disabled = false;
const s3Settings = new RemoteAttachmentsS3Settings();
s3Settings.bucketName = "s3-bucket";
s3Settings.awsAccessKey = "test-key";
s3Settings.awsSecretKey = "test-secret";
s3Destination.s3Settings = s3Settings;

// Azure destination
const azureDestination = new RemoteAttachmentsDestinationConfiguration();
azureDestination.disabled = false;
const azureSettings = new RemoteAttachmentsAzureSettings();
azureSettings.storageContainer = "azure-container";
azureSettings.accountName = "azureaccount";
azureSettings.accountKey = "azure-key";
azureDestination.azureSettings = azureSettings;

configuration.destinations["S3-Backup"] = s3Destination;
configuration.destinations["Azure-Archive"] = azureDestination;

// Optional: configure processing settings
configuration.checkFrequencyInSec = 300;
configuration.maxItemsToProcess = 1000;
configuration.concurrentUploads = 5;

await store.maintenance.send(new ConfigureRemoteAttachmentsOperation(configuration));
```

#### Bulk insert with remote attachments

```javascript
// Bulk insert documents with remote attachments
const bulkInsert = store.bulkInsert();

for (let i = 0; i < 5; i++) {
    const order = {
        company: `Company ${i}`,
        orderedAt: new Date(2024, 0, i + 1)
    };
    await bulkInsert.store(order, `orders/${i + 1}`);
}

// Upload attachments to remote storage
const remoteAt = new Date(Date.now() + 60000);
for (let i = 0; i < 5; i++) {
    const orderId = `orders/${i + 1}`;
    const attachmentData = Buffer.from(`Attachment data for order ${i + 1}`);
    const remoteParams = new RemoteAttachmentParameters(
        "S3-Backup",  // destination identifier
        remoteAt      // upload time
    );

    await bulkInsert.attachmentsFor(orderId)
        .store(`invoice-${i + 1}.pdf`, attachmentData, "application/pdf", remoteParams);
}

await bulkInsert.finish();
```

#### Mixed local and remote attachments

```javascript
// Bulk insert with both local and remote attachments
const bulkInsert = store.bulkInsert();
const remoteAt = new Date(Date.now() + 120000);

for (let i = 0; i < 4; i++) {
    const order = { company: `Company ${i}`, orderedAt: new Date() };
    await bulkInsert.store(order, `orders/${i}`);

    const attachmentData = Buffer.from(`Attachment ${i}`);

    if (i % 2 === 0) {
        // Store in remote storage
        const remoteParams = new RemoteAttachmentParameters("S3-Backup", remoteAt);
        await bulkInsert.attachmentsFor(`orders/${i}`)
            .store(`remote-${i}.dat`, attachmentData, "application/octet-stream", remoteParams);
    } else {
        // Store locally in RavenDB
        await bulkInsert.attachmentsFor(`orders/${i}`)
            .store(`local-${i}.dat`, attachmentData, "application/octet-stream");
    }
}

await bulkInsert.finish();
```

>##### Related tests:
> <small>[configure S3 remote attachments](https://github.com/ravendb/ravendb-nodejs-client/blob/v7.0/test/Ported/Attachments/RemoteAttachmentsBasicTests.ts#L21)</small>  
> <small>[configure Azure remote attachments](https://github.com/ravendb/ravendb-nodejs-client/blob/v7.0/test/Ported/Attachments/RemoteAttachmentsBasicTests.ts#L57)</small>  
> <small>[configure multiple destinations](https://github.com/ravendb/ravendb-nodejs-client/blob/v7.0/test/Ported/Attachments/RemoteAttachmentsBasicTests.ts#L217)</small>  
> <small>[configure with frequency and upload settings](https://github.com/ravendb/ravendb-nodejs-client/blob/v7.0/test/Ported/Attachments/RemoteAttachmentsBasicTests.ts#L283)</small>  
> <small>[bulk insert with remote parameters](https://github.com/ravendb/ravendb-nodejs-client/blob/v7.0/test/Ported/Attachments/BulkInsertRemoteAttachmentsTests.ts#L46)</small>  
> <small>[mixed local and remote attachments](https://github.com/ravendb/ravendb-nodejs-client/blob/v7.0/test/Ported/Attachments/BulkInsertRemoteAttachmentsTests.ts#L100)</small>  

## TimeSeries

#### Store time series 
```javascript
const session = store.openSession();

// Create a document with time series
await session.store({ name: "John" }, "users/1");
const tsf = session.timeSeriesFor("users/1", "heartbeat");

// Append a new time series entry
tsf.append(new Date(), 120);

await session.saveChanges();
```

>##### Related tests:
> <small>[can use time series](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L759)</small>  
> <small>[canCreateSimpleTimeSeries](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/TimeSeries/TimeSeriesSessionTest.ts#L18)</small>  
> <small>[usingDifferentTags](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/TimeSeries/TimeSeriesSessionTest.ts#L217)</small>  
> <small>[canStoreAndReadMultipleTimestamps](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/TimeSeries/TimeSeriesSessionTest.ts#L372)</small>  
> <small>[canStoreLargeNumberOfValues](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/TimeSeries/TimeSeriesSessionTest.ts#L430)</small>  
> <small>[shouldDeleteTimeSeriesUponDocumentDeletion](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/TimeSeries/TimeSeriesSessionTest.ts#L729)</small>

#### Get time series for document
```javascript
const session = store.openSession();

// Get time series for document by time series name
const tsf = session.timeSeriesFor("users/1", "heartbeat");

// Get all time series entries
const heartbeats = await tsf.get();
```

>##### Related tests:
> <small>[canCreateSimpleTimeSeries](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/TimeSeries/TimeSeriesSessionTest.ts#L18)</small>  
> <small>[canStoreLargeNumberOfValues](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/TimeSeries/TimeSeriesSessionTest.ts#L430)</small>  
> <small>[canRequestNonExistingTimeSeriesRange](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/TimeSeries/TimeSeriesSessionTest.ts#L544)</small>  
> <small>[canGetTimeSeriesNames2](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/TimeSeries/TimeSeriesSessionTest.ts#L648)</small>  
> <small>[canSkipAndTakeTimeSeries](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/TimeSeries/TimeSeriesSessionTest.ts#L772)</small>

## Bulk Insert

```javascript
// Create a bulk insert instance from the DocumentStore
const bulkInsert = store.bulkInsert();

// Store multiple documents
for (const name of ["Anna", "Maria", "Miguel", "Emanuel", "Dayanara", "Aleida"]) {
    const user = new User({ name });
    await bulkInsert.store(user);
    // The data stored in bulkInsert will be streamed to the server in batches 
}

// Sample documents stored:
// User { name: 'Anna', id: 'users/1-A' }
// User { name: 'Maria', id: 'users/2-A' }
// User { name: 'Miguel', id: 'users/3-A' }
// User { name: 'Emanuel', id: 'users/4-A' }
// User { name: 'Dayanara', id: 'users/5-A' }
// User { name: 'Aleida', id: 'users/6-A' }

// Call finish to send all remaining data to the server
await bulkInsert.finish();
```

>##### Related tests:
> <small>[bulk insert example](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L279)</small>  
> <small>[simple bulk insert should work](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/BulkInsert/BulkInsertsTest.ts#L23)</small>  
> <small>[bulk insert can be aborted](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/BulkInsert/BulkInsertsTest.ts#L95)</small>  
> <small>[can modify metadata with bulk insert](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/BulkInsert/BulkInsertsTest.ts#L136)</small>  

## Changes API

Listen for database changes e.g. document changes.

```javascript
// Subscribe to change notifications
const changes = store.changes();

// Subscribe for all documents, or for specific collection (or other database items)
const docsChanges = changes.forAllDocuments();

// Handle changes events 
docsChanges.on("data", change => {
    // A sample change data recieved:
    // { type: 'Put',
    //   id: 'users/1-A',
    //   collectionName: 'Users',
    //   changeVector: 'A:2-QCawZTDbuEa4HUBORhsWYA' }
});

docsChanges.on("error", err => {
    // handle errors
})

{
    const session = store.openSession();
    await session.store(new User({ name: "Starlord" }));
    await session.saveChanges();
}

// ...
// Dispose the changes instance when you're done
changes.dispose();
```

>##### Related tests:
> <small>[listen to changes](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L306)</small>  
> <small>[can obtain single document changes](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/Server/Documents/Notifications/ChangesTest.ts#L25)</small>  
> <small>[can obtain all documents changes](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/Server/Documents/Notifications/ChangesTest.ts#L93)</small>  
> <small>[can obtain notification about documents starting with](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/Server/Documents/Notifications/ChangesTest.ts#L255)</small>  
> <small>[can obtain notification about documents in collection](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/Server/Documents/Notifications/ChangesTest.ts#L312)</small>  

## Aggressive caching

Serve cached responses without asking the server, for everything the action runs and awaits.

```javascript
// Cache for 5 minutes; a change on the server drops cached responses (TrackChanges, the default)
const user = await store.aggressivelyCacheFor(5 * 60_000, () => store.openSession().load("users/1"));

// Keep cached responses until the duration passes, without a Changes API connection
await store.aggressivelyCacheFor(5 * 60_000, { mode: "DoNotTrackChanges" }, () => loadDashboard());

// Duration and mode from store.conventions.aggressiveCache (one day, TrackChanges)
await store.aggressivelyCache(() => loadDashboard());

// Always ask the server, also inside an aggressive action
await store.disableAggressiveCaching(() => store.openSession().load("users/1"));
```

`TrackChanges` opens one Changes API connection per database. Use `DoNotTrackChanges` where the Changes API
is not available, such as Cloudflare Workers.

## Streaming

#### Stream documents by ID prefix
```javascript
// Filter streamed results by passing an ID prefix
// The stream() method returns a Node.js ReadableStream
const userStream = await session.advanced.stream("users/");

// Handle stream events with callback functions
userStream.on("data", user => {
    // Get only documents with ID that starts with 'users/' 
    // i.e.: User { name: 'John', id: 'users/1-A' }
});

userStream.on("error", err => {
    // handle errors
})
```

>##### Related tests:
> <small>[can stream users by prefix](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L525)</small>  
> <small>[can stream documents starting with](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/Core/Streaming/DocumentStreaming.ts#L39)</small>  

#### Stream documents by query 
```javascript
// Define a query
const query = session.query({ collection: "users" }).whereGreaterThan("age", 29);

let streamQueryStats;
// Call stream() to execute the query, it returns a Node.js ReadableStream.
// Can get query stats by passing a stats callback to stream() method
const queryStream = await session.advanced.stream(query, _ => streamQueryStats = _);

// Handle stream events with callback functions
queryStream.on("data", user => {
    // Only documents matching the query are received
    // These entities are Not tracked by the session
});

// Can get query stats by using an event listener
queryStream.once("stats", queryStats => {
    // Sample stats:
    // { resultEtag: 7464021133404493000,
    //   isStale: false,
    //   indexName: 'Auto/users/Byage',
    //   totalResults: 1,
    //   indexTimestamp: 2018-10-01T09:04:07.145Z }
});

// Stream emits an 'end' event when there is no more data to read
queryStream.on("end", () => {
   // Get info from 'streamQueryStats', the stats object
   const totalResults = streamQueryStats.totalResults;
   const indexUsed = streamQueryStats.indexName;
});

queryStream.on("error", err => {
    // handle errors
});
```

>##### Related tests:
> <small>[can stream query and get stats](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L546)</small>  
> <small>[can stream query results](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/Core/Streaming/QueryStreaming.ts#L76)</small>  
> <small>[can stream query results with query statistics](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/Core/Streaming/QueryStreaming.ts#L140)</small>  
> <small>[can stream raw query results](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/Core/Streaming/QueryStreaming.ts#L192)</small>  

## Revisions

NOTE: Please make sure revisions are enabled before trying the below.

```javascript
const session = store.openSession();
const user = {
    name: "Marcin",
    age: 30,
    pet: "Cat"
};

// Store a document
await session.store(user, "users/1");
await session.saveChanges();

// Modify the document to create a new revision
user.name = "Roman";
user.age = 40;
await session.saveChanges();

// Get revisions
const revisions = await session.advanced.revisions.getFor("users/1");

// Sample results:
// [ { name: 'Roman',
//     age: 40,
//     pet: 'Cat',
//     '@metadata': [Object],
//     id: 'users/1' },
//   { name: 'Marcin',
//     age: 30,
//     pet: 'Cat',
//     '@metadata': [Object],
//     id: 'users/1' } ]
```

>##### Related tests:
> <small>[can get revisions](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L737)</small>  
> <small>[canGetRevisionsByDate](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Issues/RavenDB_11770.ts#L21)</small>  
> <small>[can handle revisions](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/RevisionsTest.ts#L35)</small>  
> <small>[canGetRevisionsByChangeVectors](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/RevisionsTest.ts#L149)</small>  

## Suggestions

Suggest options for similar/misspelled terms

```javascript
// Some documents in users collection with misspelled name term
// [ User {
//     name: 'Johne',
//     age: 30,
//     ...
//     id: 'users/1-A' },
//   User {
//     name: 'Johm',
//     age: 31,
//     ...
//     id: 'users/2-A' },
//   User {
//     name: 'Jon',
//     age: 32,
//     ...
//     id: 'users/3-A' },
// ]

// Static index definition
class UsersIndex extends AbstractJavaScriptIndexCreationTask {
    constructor() {
        super();
        this.map(User, doc => {
            return {
                name: doc.name
            }
        });
        
        // Enable the suggestion feature on index-field 'name'
        this.suggestion("name"); 
    }
}

// ...
const session = store.openSession();

// Query for similar terms to 'John'
// Note: the term 'John' itself will Not be part of the results

const suggestedNameTerms = await session.query(User, UsersIndex)
    .suggestUsing(x => x.byField("name", "John")) 
    .execute();

// Sample results:
// { name: { name: 'name', suggestions: [ 'johne', 'johm', 'jon' ] } }
```

>##### Related tests:
> <small>[can suggest](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L581)</small>  
> <small>[canChainSuggestions](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Issues/RavenDB_9584.ts#L19)</small>  
> <small>[canUseAliasInSuggestions](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Issues/RavenDB_9584.ts#L42)</small>  
> <small>[canUseSuggestionsWithAutoIndex](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Issues/RavenDB_9584.ts#L60)</small>  
> <small>[can suggest using linq](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/Suggestions/SuggestionsTest.ts#L39)</small>  
> <small>[can suggest using multiple words](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/Suggestions/SuggestionsTest.ts#L78)</small>  
> <small>[can get suggestions with options](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/Suggestions/SuggestionsTest.ts#L125)</small>  

## Vector Search

Perform similarity searches using vector embeddings to find documents based on semantic similarity.

#### Basic vector search

```javascript
// Query using numeric embedding values
await session.query({ collection: "Dtos" })
    .vectorSearch(
        field => field.withField("VectorField"),
        factory => factory.byEmbedding([0.3, 0.4, 0.5])
    )
    .all();
```

#### Vector search with similarity and number of candidates

```javascript
// Search with similarity threshold and candidate limits
await session.query({ collection: "Dtos" })
    .vectorSearch(
        field => field.withField("VectorField"),
        factory => factory.byEmbedding([0.3, 0.4, 0.5]),
        {
            similarity: 0.75,
            numberOfCandidates: 50
        }
    )
    .all();
```

#### Vector search with text embeddings

```javascript
// Search using text that will be converted to embeddings
await session.query({ collection: "Dtos" })
    .vectorSearch(
        field => field.withText("TextualValue"),
        factory => factory.byText("search text")
    )
    .all();
```

#### Vector search with AI task

```javascript
// Use AI task for text embedding conversion
await session.query({ collection: "Dtos" })
    .vectorSearch(
        field => field.withText("TextualValue").usingTask("openai-task"),
        factory => factory.byText("query text")
    )
    .all();
```

#### Vector search with quantization

```javascript
// Search with Int8 quantization for reduced memory footprint
await session.query({ collection: "Dtos" })
    .vectorSearch(
        field => field.withEmbedding("EmbeddingSBytes", "Int8"),
        factory => factory.byEmbedding([1, 2, 3]),
        { similarity: 0.75 }
    )
    .all();
```

#### Vector search using document reference

```javascript
// Search for similar documents using an existing document's embeddings
await session.query({ collection: "Dtos" })
    .vectorSearch(
        field => field.withField("VectorField"),
        factory => factory.forDocument("dtos/1")
    )
    .all();
```

#### Create index with vector search

```javascript
// Define index with vector search configuration
class Dtos_ByEmbeddingSingles extends AbstractJavaScriptIndexCreationTask {
    constructor() {
        super();

        this.map("Dtos", p => {
            return {
                "EmbeddingSingles": p.EmbeddingSingles,
            };
        });

        this.vectorField("vectorField", {
            numberOfEdges: 33,
            numberOfCandidatesForIndexing: 43,
            sourceEmbeddingType: "Text",
            destinationEmbeddingType: "Single"
        });
    }
}

// Execute the index
const dtoIndex = new Dtos_ByEmbeddingSingles();
await dtoIndex.execute(store);
```

>##### Related tests:
> <small>[basic vector search with numeric embedding](https://github.com/ravendb/ravendb-nodejs-client/blob/v7.0/test/Documents/Queries/VectorSearchTest.ts#L60)</small>  
> <small>[vector search with similarity and candidates](https://github.com/ravendb/ravendb-nodejs-client/blob/v7.0/test/Documents/Queries/VectorSearchTest.ts#L221)</small>  
> <small>[vector search with text field](https://github.com/ravendb/ravendb-nodejs-client/blob/v7.0/test/Documents/Queries/VectorSearchTest.ts#L139)</small>  
> <small>[vector search with AI task](https://github.com/ravendb/ravendb-nodejs-client/blob/v7.0/test/Documents/Queries/VectorSearchTest.ts#L44)</small>  
> <small>[vector search with Int8 quantization](https://github.com/ravendb/ravendb-nodejs-client/blob/v7.0/test/Documents/Queries/VectorSearchTest.ts#L103)</small>  
> <small>[vector search using forDocument](https://github.com/ravendb/ravendb-nodejs-client/blob/v7.0/test/Documents/Queries/VectorSearchTest.ts#L382)</small>  
> <small>[create index with vector search configuration](https://github.com/ravendb/ravendb-nodejs-client/blob/v7.0/test/Documents/Queries/VectorSearchTest.ts#L471)</small>  

## Embeddings Generation

Automatically generate and maintain vector embeddings for your documents using AI models.

#### Configure connection string

```javascript
// Create AI connection string for embeddings
const aiConnectionString = new AiConnectionString();
aiConnectionString.name = "openai-embeddings";
aiConnectionString.modelType = "TextEmbeddings";
aiConnectionString.embeddedSettings = new EmbeddedSettings();

await store.maintenance.send(new PutConnectionStringOperation(aiConnectionString));
```

#### Path-based embeddings configuration

```javascript
// Generate embeddings from specific document fields
const config = new EmbeddingsGenerationConfiguration();
config.name = "Products Embeddings";
config.collection = "Products";
config.connectionStringName = "openai-embeddings";
config.identifier = config.generateIdentifier();

// Define which paths to generate embeddings for
config.embeddingsPathConfigurations = [
    {
        path: "Description",
        chunkingOptions: {
            chunkingMethod: "PlainTextSplitParagraphs",
            maxTokensPerChunk: 256,
            overlapTokens: 32
        }
    },
    {
        path: "Details",
        chunkingOptions: {
            chunkingMethod: "MarkDownSplitParagraphs",
            maxTokensPerChunk: 512,
            overlapTokens: 64
        }
    }
];

config.chunkingOptionsForQuerying = {
    chunkingMethod: "PlainTextSplit",
    maxTokensPerChunk: 256,
    overlapTokens: 0
};

config.quantization = "Int8";

// Add the embeddings generation task
const result = await store.maintenance.send(new AddEmbeddingsGenerationOperation(config));
```

#### Script-based embeddings configuration

```javascript
// Use custom script to combine multiple fields
const config = new EmbeddingsGenerationConfiguration();
config.name = "Articles Embeddings";
config.collection = "Articles";
config.connectionStringName = "openai-embeddings";
config.identifier = config.generateIdentifier();

config.embeddingsTransformation = {
    script: `
        var title = this.Title || "";
        var body = this.Body || "";
        var combined = title + "\\n\\n" + body;
        
        embeddings.generate({
            text: combined,
            field: "ContentEmbedding"
        });
    `,
    chunkingOptions: {
        chunkingMethod: "MarkDownSplitParagraphs",
        maxTokensPerChunk: 512,
        overlapTokens: 64
    }
};

config.chunkingOptionsForQuerying = {
    chunkingMethod: "PlainTextSplit",
    maxTokensPerChunk: 256,
    overlapTokens: 0
};

config.quantization = "Single";

const result = await store.maintenance.send(new AddEmbeddingsGenerationOperation(config));
```

#### Update embeddings configuration

```javascript
// Update existing embeddings generation task
const config = new EmbeddingsGenerationConfiguration();
// ... configure settings ...

config.quantization = "Single";
config.embeddingsCacheExpiration = 30 * 24 * 60 * 60 * 1000; // 30 days

const updateOperation = new UpdateEmbeddingsGenerationOperation(taskId, config);
const updateResult = await store.maintenance.send(updateOperation);
```

#### Supported quantization types

```javascript
// Quantization reduces memory usage
config.quantization = "Int8";    // 8-bit integers
config.quantization = "Single";  // 32-bit floats (default)
config.quantization = "Binary";  // 1-bit binary
```

>##### Related tests:
> <small>[path-based embeddings configuration](https://github.com/ravendb/ravendb-nodejs-client/blob/v7.0/test/Ported/Documents/Operations/EmbeddingsGenerationEtlTest.ts#L37)</small>  
> <small>[script-based embeddings configuration](https://github.com/ravendb/ravendb-nodejs-client/blob/v7.0/test/Ported/Documents/Operations/EmbeddingsGenerationEtlTest.ts#L89)</small>  
> <small>[update embeddings generation task](https://github.com/ravendb/ravendb-nodejs-client/blob/v7.0/test/Ported/Documents/Operations/EmbeddingsGenerationEtlTest.ts#L141)</small>  
> <small>[validate quantization types](https://github.com/ravendb/ravendb-nodejs-client/blob/v7.0/test/Ported/Documents/Operations/EmbeddingsGenerationEtlTest.ts#L186)</small>  
> <small>[validate chunking methods](https://github.com/ravendb/ravendb-nodejs-client/blob/v7.0/test/Ported/Documents/Operations/EmbeddingsGenerationEtlTest.ts#L225)</small>  
> <small>[get ongoing task info](https://github.com/ravendb/ravendb-nodejs-client/blob/v7.0/test/Ported/Documents/Operations/EmbeddingsGenerationEtlTest.ts#L359)</small>  

## GenAI

Use GenAI ETL to enrich documents with AI-generated content from language models.

#### Configure AI connection string

```javascript
// Create AI connection string for GenAI
const aiConnectionString = new AiConnectionString();
aiConnectionString.name = "openai-genai";
aiConnectionString.identifier = "openai-test";
aiConnectionString.modelType = "Chat";
aiConnectionString.openAiSettings = new OpenAiSettings(
    "your-api-key",
    "https://api.openai.com",
    "gpt-5"
);

await store.maintenance.send(new PutConnectionStringOperation(aiConnectionString));
```

#### Add GenAI ETL task

```javascript
// Create GenAI configuration
const config = new GenAiConfiguration();
config.name = "Users GenAI Task";
config.connectionStringName = "openai-genai";
config.collection = "Users";
config.identifier = "users-genai";

// Define transformation script
const transformation = new GenAiTransformation();
transformation.script = "ai.genContext({ name: this.Name });";
config.genAiTransformation = transformation;

// Configure prompt and output
config.prompt = "Enrich user document: {{context}}";
config.sampleObject = JSON.stringify({ result: "sample" });
config.updateScript = "function update(doc, result) { doc.genai = result; return doc; }";

// Validate configuration
const errors = config.validate();
if (errors.length > 0) {
    console.error("Validation errors:", errors);
}

// Add the task
const operation = new AddGenAiOperation(config, StartingPointChangeVector.LastDocument);
const result = await store.maintenance.send(operation);

// result.taskId, result.identifier, result.raftCommandIndex
```

#### Update GenAI ETL task

```javascript
// Update existing GenAI task configuration
const updatedConfig = new GenAiConfiguration();
updatedConfig.name = "Users GenAI Task";
updatedConfig.connectionStringName = "openai-genai";
updatedConfig.collection = "Users";
updatedConfig.identifier = "users-genai";
updatedConfig.prompt = "Updated prompt: {{context}}";
updatedConfig.sampleObject = JSON.stringify({ result: "updated" });
updatedConfig.updateScript = "function update(doc, result) { doc.genai = result; return doc; }";

// Updated transformation script
const updatedTransformation = new GenAiTransformation();
updatedTransformation.script = "ai.genContext({ name: this.Name, updated: true });";
updatedConfig.genAiTransformation = updatedTransformation;

// Update with reset option
const updateOperation = new UpdateGenAiOperation(
    taskId,
    updatedConfig,
    StartingPointChangeVector.BeginningOfTime,
    true  // reset processing
);

const updateResult = await store.maintenance.send(updateOperation);
```

#### GenAI configuration requirements

```javascript
// Must provide either JSON schema OR sample object
const config = new GenAiConfiguration();
config.prompt = "Generate content";
config.updateScript = "function update(doc, result) { return doc; }";

// Option 1: Provide sample object
config.sampleObject = JSON.stringify({ key: "value" });

// Option 2: Provide JSON schema
config.jsonSchema = JSON.stringify({
    type: "object",
    properties: {
        key: { type: "string" }
    }
});

// Without either, validation will fail
const errors = config.validate();
```

>##### Related tests:
> <small>[add GenAI ETL task](https://github.com/ravendb/ravendb-nodejs-client/blob/v7.0/test/Ported/Documents/Operations/GenAiEtlTest.ts#L53)</small>  
> <small>[update GenAI task and change starting point](https://github.com/ravendb/ravendb-nodejs-client/blob/v7.0/test/Ported/Documents/Operations/GenAiEtlTest.ts#L71)</small>  
> <small>[validation requires schema or sample object](https://github.com/ravendb/ravendb-nodejs-client/blob/v7.0/test/Ported/Documents/Operations/GenAiEtlTest.ts#L109)</small>  

## CDC Sink

Sync changes from a relational database (SQL Server, PostgreSQL) into RavenDB documents using change data capture.

#### Create a CDC Sink task

```javascript
// Map the source SQL table "orders" to the RavenDB collection "Orders"
const configuration = {
    name: "orders-cdc",
    connectionStringName: "<Your SQL connection string name>",
    tables: [
        {
            collectionName: "Orders",
            sourceTableSchema: "public",
            sourceTableName: "orders",
            // Primary key columns are used for document ID generation
            primaryKeyColumns: ["id"],
            columns: [
                { column: "id", name: "Id" },
                { column: "customer", name: "Customer" },
                // Parse a jsonb column as a native JSON object instead of a string
                { column: "details", name: "Details", type: "Json" }
            ],
            // Embed the "order_lines" table as an array inside each order document
            embeddedTables: [
                {
                    sourceTableName: "order_lines",
                    propertyName: "Lines",
                    type: "Array",
                    primaryKeyColumns: ["line_id"],
                    joinColumns: ["order_id"],
                    columns: [
                        { column: "line_id", name: "Id" },
                        { column: "product", name: "Product" },
                        { column: "quantity", name: "Quantity" }
                    ]
                }
            ]
        }
    ]
};

const result = await store.maintenance.send(new AddCdcSinkOperation(configuration));
console.log(result.taskId);  // the ID of the created ongoing task
```

#### Update a CDC Sink task

```javascript
// Archive documents instead of deleting them when the source row is deleted
configuration.tables[0].onDelete = {
    ignoreDeletes: true,
    patch: "this.Archived = true;"
};

const updateResult = await store.maintenance.send(new UpdateCdcSinkOperation(result.taskId, configuration));
// The update replaces the task, so it gets a NEW task ID - use it for further operations
console.log(updateResult.taskId);
```

## Server-Wide Connection Strings

Define a connection string once at the cluster level and have it propagated to all databases (with optional exclusions).

#### Create, read and remove a server-wide connection string

```javascript
const serverWide = new ServerWideConnectionString();
serverWide.connectionString = Object.assign(new RavenConnectionString(), {
    name: "central-raven",
    database: "Reports",
    topologyDiscoveryUrls: ["https://reports.example.com"]
});
// Databases listed here will not receive the connection string
serverWide.excludedDatabases = ["Sandbox"];

await store.maintenance.server.send(new PutServerWideConnectionStringOperation(serverWide));

// All server-wide connection strings, or filter by name and type
const all = await store.maintenance.server.send(new GetServerWideConnectionStringsOperation());
const one = await store.maintenance.server.send(new GetServerWideConnectionStringsOperation("central-raven", "Raven"));
// Each result exposes usedBy: the ETL/replication/sink tasks and AI agents
// (across all databases) that currently reference the connection string
console.log(one.results[0].usedBy);

// Removal fails if the connection string is in use by any ongoing task
await store.maintenance.server.send(new RemoveServerWideConnectionStringOperation(serverWide.connectionString));
```

## Snowflake ETL

Transfer documents to a Snowflake data warehouse using an ETL task.

#### Add a Snowflake ETL task

```javascript
const connectionString = Object.assign(new SnowflakeConnectionString(), {
    name: "snowflake",
    connectionString: "ACCOUNT=my-account;USER=etl;PASSWORD=..."
});
await store.maintenance.send(new PutConnectionStringOperation(connectionString));

const etl = Object.assign(new SnowflakeEtlConfiguration(), {
    connectionStringName: "snowflake",
    transforms: [{ name: "orders", collections: ["Orders"], script: "loadToOrders(this);" }],
    snowflakeTables: [{ tableName: "Orders", documentIdColumn: "Id", insertOnlyMode: false }]
});
await store.maintenance.send(new AddEtlOperation(etl));
```

## Queue Brokers: Azure Service Bus, Azure Queue Storage, Amazon SQS

In addition to Kafka and RabbitMQ, `QueueConnectionString` supports the Azure Service Bus, Azure Queue Storage and Amazon SQS brokers for Queue ETL and Queue Sink tasks.

#### Configure a queue broker connection string

```javascript
// Azure Service Bus: connection string, Microsoft Entra ID, or Managed Identity
const serviceBus = Object.assign(new QueueConnectionString(), {
    name: "sb",
    brokerType: "AzureServiceBus",
    azureServiceBusConnectionSettings: {
        passwordless: { namespace: "mynamespace.servicebus.windows.net" }
    }
});

// Azure Queue Storage: connection string, Entra ID, or Managed Identity
const queueStorage = Object.assign(new QueueConnectionString(), {
    name: "aqs",
    brokerType: "AzureQueueStorage",
    azureQueueStorageConnectionSettings: {
        passwordless: { storageAccountName: "myaccount" }
    }
});

// Amazon SQS: basic credentials or the ambient AWS identity
const sqs = Object.assign(new QueueConnectionString(), {
    name: "sqs",
    brokerType: "AmazonSqs",
    amazonSqsConnectionSettings: {
        basic: { accessKey: "...", secretKey: "...", regionName: "eu-west-1" }
    }
});
```

For Queue Sink scripts on Azure Service Bus, `AzureServiceBusSinkSource` encodes the sources for `QueueSinkScript.queues`: `AzureServiceBusSinkSource.queue("orders")` for a queue, `AzureServiceBusSinkSource.subscription("topic", "subscription")` for a topic subscription.

## Client Certificate Management

#### Edit a client certificate

`EditClientCertificateOperation` replaces a certificate's name, permissions, clearance and disabled state. The SSO fields (`ssoServerPublicKeyPinningHashes`, `allowAnySsoServer`, `ssoIdentifiers`) are opt-in: leaving them undefined keeps the certificate's existing SSO settings untouched, while passing a value (even an empty list) fully replaces the stored value.

```javascript
await store.maintenance.server.send(new EditClientCertificateOperation({
    thumbprint,
    name: "sso-user",
    clearance: "ValidUser",
    permissions: { Northwind: "ReadWrite" },
    disabled: false,
    ssoIdentifiers: [{ provider: "Github", identifier: "octocat" }]
}));
```

`GetCertificatesOperation` results expose the matching metadata: `usage`, `disabled`, `ssoServerPublicKeyPinningHashes`, `allowAnySsoServer` and `ssoIdentifiers`.

## Server Logs Configuration

`GetLogsConfigurationOperation` returns the server logging setup (`logs`, `auditLogs`, `microsoftLogs`, `adminLogs`). `SetLogsConfigurationOperation` changes the minimum level and the filters at runtime; pass `persist: true` to also store the level in the server `settings.json`. Requires RavenDB 7.0 or newer.

```javascript
const { logs } = await store.maintenance.server.send(new GetLogsConfigurationOperation());
console.log(logs.currentMinLevel); // "Info" - level in effect right now
console.log(logs.minLevel);        // level from the server configuration, applied after restart

// Lower the level and keep only messages from one component
await store.maintenance.server.send(new SetLogsConfigurationOperation({
    logs: {
        minLevel: "Debug",
        filters: [{
            minLevel: "Debug",
            maxLevel: "Fatal",
            condition: "contains('${logger}', 'Raven.Server.Documents')",
            action: "Log"
        }],
        logFilterDefaultAction: "Ignore"
    }
}));
```

Levels are `Trace`, `Debug`, `Info`, `Warn`, `Error`, `Fatal` and `Off`. The `microsoftLogs: { minLevel }` and `adminLogs: { minLevel, filters, logFilterDefaultAction }` sections are set the same way.

## Schema Validation

Validate documents against JSON schemas before storing them in the database.

#### Basic schema validation

```javascript
// Define JSON schema for validation
const userSchema = JSON.stringify({
    type: "object",
    properties: {
        age: {
            type: "integer",
            minimum: 21,
            maximum: 67
        }
    },
    required: ["age"]
});

// Configure validation for Users collection
const configuration = {
    validatorsPerCollection: {
        "Users": {
            schema: userSchema
        }
    }
};

await store.maintenance.send(new ConfigureSchemaValidationOperation(configuration));

// Try to store invalid document (age < 21)
const session = store.openSession();
await session.store({ age: 17 }, "users/1");

try {
    await session.saveChanges();  // Will throw validation error
} catch (error) {
    console.log(error.message);
}

// Store valid document (age within range)
const session2 = store.openSession();
await session2.store({ age: 39 }, "users/2");
await session2.saveChanges();  // Success
```

#### Disable and enable validation

```javascript
// Configure schema with disabled flag
const configuration = {
    validatorsPerCollection: {
        Users: {
            schema: userSchema,
            disabled: true  // Validation disabled initially
        }
    }
};

await store.maintenance.send(new ConfigureSchemaValidationOperation(configuration));

// Invalid document will be accepted when disabled
const session = store.openSession();
await session.store({ age: 17 }, "users/1");
await session.saveChanges();  // Success despite invalid age

// Enable validation
configuration.validatorsPerCollection["Users"].disabled = false;
await store.maintenance.send(new ConfigureSchemaValidationOperation(configuration));

// Now validation is active
const session2 = store.openSession();
await session2.store({ age: 80 }, "users/2");

try {
    await session2.saveChanges();  // Will throw validation error
} catch (error) {
    console.log(error.message);
}
```

#### Complex schema with nested objects

```javascript
// Define complex schema with nested properties and patterns
const complexSchema = JSON.stringify({
    type: "object",
    properties: {
        name: {
            type: "string",
            minLength: 1,
            maxLength: 100
        },
        email: {
            type: "string",
            pattern: "^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$"
        },
        age: {
            type: "integer",
            minimum: 21,
            maximum: 67
        },
        address: {
            type: "object",
            properties: {
                street: { type: "string" },
                city: { type: "string" },
                zipCode: { type: "string" }
            },
            required: ["city"]
        }
    },
    required: ["name", "email", "age"]
});

const configuration = {
    validatorsPerCollection: {
        "ComplexUsers": {
            schema: complexSchema
        }
    }
};

await store.maintenance.send(new ConfigureSchemaValidationOperation(configuration));

// Invalid: missing required email field
const session1 = store.openSession();
await session1.store({
    name: "John Doe",
    age: 30
}, "users/1");

try {
    await session1.saveChanges();  // Will fail
} catch (error) {
    console.log(error.message);
}

// Valid: all required fields present
const session2 = store.openSession();
await session2.store({
    name: "John Doe",
    email: "john@example.com",
    age: 30,
    address: {
        street: "123 Main St",
        city: "New York",
        zipCode: "10001"
    }
}, "users/2");
await session2.saveChanges();  // Success
```

#### Configure multiple collections

```javascript
// Define schemas for different collections
const userSchema = JSON.stringify({
    type: "object",
    properties: {
        age: { type: "integer", minimum: 21, maximum: 67 }
    },
    required: ["age"]
});

const productSchema = JSON.stringify({
    type: "object",
    properties: {
        name: { type: "string", minLength: 1 },
        price: { type: "number", minimum: 0 }
    },
    required: ["name", "price"]
});

// Configure validation for multiple collections
const configuration = {
    validatorsPerCollection: {
        "Users": {
            schema: userSchema
        },
        "Products": {
            schema: productSchema
        }
    }
};

await store.maintenance.send(new ConfigureSchemaValidationOperation(configuration));
```

#### Get and update configuration

```javascript
// Get current schema validation configuration
const config = await store.maintenance.send(new GetSchemaValidationConfiguration());

console.log(Object.keys(config.validatorsPerCollection));  // ["Users", "Orders"]
console.log(config.validatorsPerCollection["Users"].disabled);  // false
console.log(config.validatorsPerCollection["Orders"].disabled);  // true

// Modify existing configuration
config.validatorsPerCollection["Companies"] = {
    schema: companySchema
};
config.validatorsPerCollection["Users"].disabled = true;

// Update configuration
await store.maintenance.send(new ConfigureSchemaValidationOperation(config));
```

#### Cluster-wide transactions with validation

```javascript
// Schema validation works with cluster-wide transactions
const configuration = {
    validatorsPerCollection: {
        "Users": {
            schema: userSchema
        }
    }
};

await store.maintenance.send(new ConfigureSchemaValidationOperation(configuration));

// Open cluster-wide session
const session = store.openSession({ transactionMode: "ClusterWide" });
await session.store({ age: 17 }, "users/1");

try {
    await session.saveChanges();  // Validation error in cluster-wide transaction
} catch (error) {
    console.log(error.message);
}
```

>##### Related tests:
> <small>[basic schema validation for Users collection](https://github.com/ravendb/ravendb-nodejs-client/blob/v7.0/test/Ported/SchemaValidationBasicTests.ts#L20)</small>  
> <small>[disable schema after creation](https://github.com/ravendb/ravendb-nodejs-client/blob/v7.0/test/Ported/SchemaValidationBasicTests.ts#L166)</small>  
> <small>[can start with disabled schema](https://github.com/ravendb/ravendb-nodejs-client/blob/v7.0/test/Ported/SchemaValidationBasicTests.ts#L206)</small>  
> <small>[complex schema validation](https://github.com/ravendb/ravendb-nodejs-client/blob/v7.0/test/Ported/SchemaValidationBasicTests.ts#L351)</small>  
> <small>[configure multiple collections](https://github.com/ravendb/ravendb-nodejs-client/blob/v7.0/test/Ported/SchemaValidationBasicTests.ts#L319)</small>  
> <small>[get schema validation configuration](https://github.com/ravendb/ravendb-nodejs-client/blob/v7.0/test/Ported/SchemaValidationBasicTests.ts#L250)</small>  
> <small>[update schema validation configuration](https://github.com/ravendb/ravendb-nodejs-client/blob/v7.0/test/Ported/SchemaValidationBasicTests.ts#L278)</small>  
> <small>[cluster-wide transaction validation](https://github.com/ravendb/ravendb-nodejs-client/blob/v7.0/test/Ported/SchemaValidationBasicTests.ts#L96)</small>  

## Advanced patching

```javascript
// Increment 'age' field by 1
session.advanced.increment("users/1", "age", 1);

// Set 'underAge' field to false
session.advanced.patch("users/1", "underAge", false);

await session.saveChanges();
```

Session patches are sent as RFC 6902 JsonPatch commands when the path is a plain member/index chain
(`"address.city"`, `"tags[1]"`) and the value is `null`, a string, a number or a boolean; `patchArray`
`push()`/`removeAt()` and `patchObject` `set()`/`remove()` follow the same rule. Object and `Date` values,
`increment()` and anything else keep using a JavaScript patch. JsonPatch is strict: removing a missing key or
an out-of-range index fails `saveChanges()`. `patch()` on an array index that does not exist yet, or on
JavaScript-only members such as `array.length`, also fails instead of extending or mutating the array. To keep
the legacy JavaScript behaviour:

```javascript
// Before store.initialize()
store.conventions.sessionPatchBehavior = "JavaScript"; // default: "JsonPatch"
```

`patchObject` keys always name a single property of the target object, in both modes: `map.set("a.b", value)`
writes the `"a.b"` key (JsonPatch `/settings/a.b`, JavaScript `this.settings["a.b"]`), not the nested `settings.a.b`
member that versions before 7.2.7 reached with `this.settings.a.b`. Use `session.advanced.patch(id, "settings.a.b", value)`
for a nested member.

>##### Related tests:
> <small>[can use advanced.patch](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L708)</small>  
> <small>[can patch](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/FirstClassPatchTest.ts#L18)</small>  
> <small>[can patch complex](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/FirstClassPatchTest.ts#L93)</small>  
> <small>[can add to array](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/FirstClassPatchTest.ts#L162)</small>  
> <small>[can increment](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/FirstClassPatchTest.ts#L268)</small>  
> <small>[patchWillUpdateTrackedDocumentAfterSaveChanges](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/Issues/RavenDB_11552.ts#L27)</small>  
> <small>[can patch single document](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/PatchTest.ts#L24)</small>  
> <small>[can patch multiple documents](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/PatchTest.ts#L71)</small>  

## Subscriptions

```javascript
// Create a subscription task on the server
// Documents that match the query will be send to the client worker upon opening a connection

const subscriptionName = await store.subscriptions.create({
    query: "from users where age >= 30"
});

// Open a connection
// Create a subscription worker that will consume document batches sent from the server
// Documents are sent from the last document that was processed for this subscription

const subscriptionWorker = store.subscriptions.getSubscriptionWorker({ subscriptionName });

// Worker handles incoming batches
subscriptionWorker.on("batch", (batch, callback) => {
    try {
        // Process the incoming batch items
        // Sample batch.items:
        // [ Item {
        //     changeVector: 'A:2-r6nkF5nZtUKhcPEk6/LL+Q',
        //     id: 'users/1-A',
        //     rawResult:
        //      { name: 'John',
        //        age: 30,
        //        registeredAt: '2017-11-11T00:00:00.0000000',
        //        kids: [Array],
        //        '@metadata': [Object],
        //        id: 'users/1-A' },
        //     rawMetadata:
        //      { '@collection': 'Users',
        //        '@nested-object-types': [Object],
        //        'Raven-Node-Type': 'User',
        //        '@change-vector': 'A:2-r6nkF5nZtUKhcPEk6/LL+Q',
        //        '@id': 'users/1-A',
        //        '@last-modified': '2018-10-18T11:15:51.4882011Z' },
        //     exceptionMessage: undefined } ]
        // ...

        // Call the callback once you're done
        // The worker will send an acknowledgement to the server, so that server can send next batch
        callback();
        
    } catch(err) {
        // If processing fails for a particular batch then pass the error to the callback
        callback(err);
    }
});

subscriptionWorker.on("error", err => {
   // handle errors
});

// Subscription event types: 
'batch', 'error', 'end', 'unexpectedSubscriptionError', 'afterAcknowledgment', 'connectionRetry',
'onEstablishedSubscriptionConnection', 'stateChanged'
```

The worker reports what it is doing through `subscriptionWorker.status`, a snapshot of:
- `state`: `NotStarted`, `Connecting`, `WaitingForDocuments`, `Processing`, `Retrying`, `Faulted` or `Stopped`
- `error`: the failure behind `Retrying` or `Faulted`, `null` otherwise
- `sinceUtc`: when the worker entered this state
- `failingSinceUtc`: when the worker lost the server, kept across the whole reconnect cycle and `null` while connected. `Faulted` always has it, and `Stopped` keeps the value it had, so a worker disposed while retrying still reports when it started failing

`Faulted` and `Stopped` are final. `Faulted` means the worker gave up on an error it cannot reconnect from, and it stays `Faulted` with that `error` after `dispose()`. `Stopped` means the worker was disposed before it faulted.

```javascript
subscriptionWorker.on("stateChanged", (status, worker) => {
    if (status.failingSinceUtc) {
        console.warn(`Subscription ${worker.subscriptionName} failing since ${status.failingSinceUtc.toISOString()}`, status.error);
    }
});
```

>##### Related tests:
> <small>[can subscribe](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L607)</small>  
> <small>[should stream all documents](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/Subscriptions/SubscriptionsBasicTest.ts#L143)</small>  
> <small>[should send all new and modified docs](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/Subscriptions/SubscriptionsBasicTest.ts#L202)</small>  
> <small>[should respect max doc count in batch](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/Subscriptions/SubscriptionsBasicTest.ts#L263)</small>  
> <small>[can disable subscription](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/Subscriptions/SubscriptionsBasicTest.ts#L345)</small>  
> <small>[can delete subscription](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/Subscriptions/SubscriptionsBasicTest.ts#L52)</small>  

## Using object literals for entities

To comfortably use object literals as entities,  
configure the collection name that will be used in the store conventions.  

This must be done *before* calling `initialize()` on the DocumentStore instance,  
else, your entities will be created in the *@empty* collection.

```javascript
const store = new DocumentStore(urls, database);

// Configure the collection name that will be used
store.conventions.findCollectionNameForObjectLiteral = entity => entity["collection"];
// ...
store.initialize();

// Sample object literal
const user = {
   collection: "Users",
   name: "John"
};

session = store.openSession();
await session.store(user);
await session.saveChanges();

// The document will be stored in the 'Users' collection
```

>##### Related tests:
> <small>[using object literals for entities](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/ReadmeSamples.ts#L644)</small>  
> <small>[using object literals](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/SessionApiTests.ts#L108)</small>  
> <small>[handle custom entity naming conventions + object literals](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Ported/BulkInsert/BulkInsertsTest.ts#L220)</small>  

## Using classes for entities

1. Define your model as class. Attributes should be just public properties:
```javascript
export class Product {
    constructor(
        id = null,
        title = '',
        price = 0,
        currency = 'USD',
        storage = 0,
        manufacturer = '',
        in_stock = false,
        last_update = null
    ) {
        Object.assign(this, {
            title,
            price,
            currency,
            storage,
            manufacturer,
            in_stock,
            last_update: last_update || new Date()
        });
      }
}
```

2. To store a document pass its instance to `store()`.  
   The collection name will automatically be detected from the entity's class name.  
```javascript
import { Product } from "./models"; 

let product = new Product(
  null, 'iPhone X', 999.99, 'USD', 64, 'Apple', true, new Date('2017-10-01T00:00:00'));

product = await session.store(product);
console.log(product instanceof Product);       // true
console.log(product.id.includes('products/')); // true
await session.saveChanges();
```

3. Loading a document  
```javascript
const product = await session.load('products/1-A');
console.log(product instanceof Product); // true
console.log(product.id);                 // products/1-A
```

4. Querying for documents  
```javascript
const products = await session.query({  collection: 'products' }).all();

products.forEach((product) => {
  console.log(product instanceof Product);       // true
  console.log(product.id.includes('products/')); // true
});
```  

>##### Related tests:
> <small>[using classes](https://github.com/ravendb/ravendb-nodejs-client/blob/5c14565d0c307d22e134530c8d63b09dfddcfb5b/test/Documents/SessionApiTests.ts#L173)</small>  

## Usage with TypeScript

TypeScript typings are embedded into the package (see `types` property in `package.json`).

```typescript
// file models/product.ts
export class Product {
  constructor(
    public id: string = null,
    public title: string = '',
    public price: number = 0,
    public currency: string = 'USD',
    public storage: number = 0,
    public manufacturer: string = '',
    public in_stock: boolean = false,
    public last_update: Date = null
  ) {}
}

// file app.ts
import {Product} from "models/product";
import {DocumentStore, IDocumentStore, IDocumentSession, IDocumentQuery, DocumentConstructor, QueryOperators} from 'ravendb';

const store: IDocumentStore = new DocumentStore('url', 'database name');
let session: IDocumentSession;

store.initialize();

(async (): Promise<void> => {
  let product = new Product(
    null, 'iPhone X', 999.99, 'USD', 64, 'Apple', true, new Date('2017-10-01T00:00:00')
  );

  await session.store<Product>(product);
  await session.saveChanges();
  console.log(product instanceof Product);       // true
  console.log(product.id.includes('products/')); // true

  product = await session.load<Product>('products/1-A');
  console.log(product instanceof Product); // true
  console.log(product.id);                 // products/1-A

  let products: Product[] = await session
    .query<Product>({ collection: 'Products' })
    .waitForNonStaleResults()
    .whereEquals('manufacturer', 'Apple')
    .whereEquals('in_stock', true)
    .whereBetween('last_update', new Date('2017-10-01T00:00:00'), new Date())
    .whereGreaterThanOrEqual('storage', 64)
    .all();

  products.forEach((product: Product): void => {
    console.log(product instanceof Product);       // true
    console.log(product.id.includes('products/')); // true
  });
})();
```

## Working with a secure server

1. Fill auth options object.  
   Pass the contents of the pem/pfx certificate, specify its type, and (optionally) a passphrase:
```javascript
const {DocumentStore, Certificate} = require('ravendb');

const certificate = `
-----BEGIN CERTIFICATE-----
...
-----END CERTIFICATE-----
-----BEGIN RSA PRIVATE KEY-----
...
-----END RSA PRIVATE KEY-----
`;

let authOptions = {
  certificate,
  type: "pem",
  password: "my passphrase" // optional  
};
``` 

The private key block may be PKCS#1 (`BEGIN RSA PRIVATE KEY`), PKCS#8 (`BEGIN PRIVATE KEY`,
what OpenSSL 3 emits by default) or SEC1 (`BEGIN EC PRIVATE KEY`).

PFX certificates content should be passed as a `Buffer` object:

```javascript
const {DocumentStore} = require('ravendb');
const fs = require('fs');

const certificate = './cert.pfx';

let authOptions = {
  certificate: fs.readFileSync(certificate),
  type: "pfx",
  password: 'my passphrase' // optional  
};
``` 

2. Pass auth options as third argument to `DocumentStore` constructor:

```javascript
let store = new DocumentStore('url', 'databaseName', authOptions);
store.initialize();
```

## HTTP compression

Like the C# client, request bodies are compressed with zstd by default. On Node.js responses are accepted
as zstd too; on Bun, Deno and Cloudflare Workers the runtime's `fetch` negotiates its default encodings.

```javascript
const store = new DocumentStore(urls, database);
store.conventions.httpCompressionAlgorithm = "Gzip"; // "Zstd" (default) or "Gzip"
store.conventions.useHttpCompression = false;        // send request bodies uncompressed and not chunked
store.conventions.useHttpDecompression = false;      // ask the server for uncompressed responses
store.initialize();
```

## Cloudflare Workers

The client runs on [Cloudflare Workers](https://developers.cloudflare.com/workers/).
Three Workers-specific things to know:

**1. Enable the Node.js compatibility flag.** The client uses a few Node built-ins
(`node:stream`, `node:events`, …). Add `nodejs_compat` to your `wrangler.toml`:

```toml
compatibility_flags = ["nodejs_compat"]
compatibility_date = "2024-09-23" # or newer
```

The package ships `workerd` and `worker` export conditions, so wrangler/esbuild and
framework bundlers (OpenNext, Vite, …) automatically resolve the Workers-compatible
ESM build — you do not need any bundler aliases or `serverExternalPackages` tweaks.

**2. On frameworks that use Nitro (TanStack Start, Nuxt, Nitro), make sure Node
built-ins resolve to the runtime — not to `unenv` stubs.** Nitro polyfills Node with
[`unenv`](https://github.com/unjs/unenv), whose `node:stream` is incomplete. If Node.js
compatibility is not enabled, the first request fails and the client raises a descriptive
error (the underlying `[unenv] PassThrough is not implemented yet!` is kept as its cause):

```
InvalidOperationException: The RavenDB client requires a working node:stream on Cloudflare
Workers, but this runtime provided an incomplete polyfill. Enable Node.js compatibility by
adding compatibility_flags = ["nodejs_compat"] (and a recent compatibility_date) to your
wrangler configuration. ...
```

The fix is to enable Cloudflare's real Node.js compatibility so Nitro defers `node:`
built-ins to `workerd` instead of stubbing them. Provide a `wrangler.toml` (that Nitro
reads at build time) with the flag, and set a recent `compatibilityDate` in your Nitro
/ TanStack Start config:

```toml
# wrangler.toml (read by Nitro at build time)
compatibility_date = "2024-09-23" # or newer
compatibility_flags = ["nodejs_compat"]
```

You can confirm it worked: the built bundle no longer inlines `unenv` `node:*` stubs,
and requests stream responses successfully.

**3. mTLS is done with a Cloudflare `mtls_certificate` binding, not `authOptions`.**
Workers cannot present an X.509 client certificate from JavaScript — not via `fetch`,
not via `cloudflare:sockets`, not via `node:tls` under `nodejs_compat`. Configuring a
certificate through `authOptions` therefore fails fast: `DocumentStore.initialize()`
throws an error explaining the options. The supported mechanism is an
`mtls_certificate` binding: upload the client certificate to Cloudflare and hand the
client a `fetch` bound to that certificate via `conventions.customFetch`:

```bash
# Upload the RavenDB client certificate (PEM: cert + key) once:
npx wrangler mtls-certificate upload --cert client.crt --key client.key --name ravendb
```

```toml
# wrangler.toml — bind the uploaded certificate
mtls_certificates = [
  { binding = "RAVENDB_CERT", certificate_id = "<id printed by the upload command>" }
]
```

```javascript
import { DocumentStore } from "ravendb";

export default {
  async fetch(request, env) {
    // `env` (and therefore the binding) is only available inside the handler.
    const store = new DocumentStore("https://a.free.example.ravendb.cloud", "MyDatabase");

    // Route every request through the mTLS binding's fetch. Because the binding
    // presents the client certificate at the TLS layer, do NOT also pass authOptions.
    store.conventions.customFetch = env.RAVENDB_CERT.fetch.bind(env.RAVENDB_CERT);
    store.initialize();

    const session = store.openSession();
    const doc = await session.load("users/1");
    return Response.json(doc ?? null);
  }
};
```

Creating the binding requires access to the Cloudflare account that owns the
deployment (`wrangler.toml` plus an "SSL and Certificates Edit" API token). If the app
is deployed through a platform that owns the account for you (e.g. Lovable), export
the project to your own Cloudflare account — a free plan is enough — or move the
RavenDB calls to a backend you host that supports mTLS and call that backend from the
worker.

**4. Features that need raw sockets do not work on workerd.** The Changes API uses a
WebSocket client (`ws`) and subscriptions use a raw TCP (`node:tls`) connection —
neither is available on Cloudflare Workers, regardless of how mTLS is provided. Use
the document/query APIs from workers, and run Changes API consumers and subscription
workers on a Node process. Aggressive caching tracks changes through the Changes API by
default, so in a worker pass `{ mode: "DoNotTrackChanges" }` to `store.aggressivelyCacheFor()`.

A minimal, runnable load check lives in [`test/cloudflare-worker`](./test/cloudflare-worker)
and runs in CI.

## Deno

The client runs on [Deno](https://deno.com) (2.x), including X.509
client-certificate authentication: configure `authOptions` with a **PEM** certificate
exactly like on Node, and the client presents it through `Deno.createHttpClient`.

```javascript
import { DocumentStore } from "ravendb";

const authOptions = {
    type: "pem",
    certificate: Deno.readTextFileSync("client.pem"), // certificate + private key
    ca: Deno.readTextFileSync("ca.pem")               // optional, for a private CA
};

const store = new DocumentStore("https://a.free.example.ravendb.cloud", "MyDatabase", authOptions);
store.initialize();
```

Deno-specific notes:

- **PEM only.** `Deno.createHttpClient` does not accept PKCS#12 archives or encrypted
  keys, so a PFX certificate or a PEM with a passphrase throws an actionable error —
  convert with `openssl pkcs12 -in cert.pfx -out cert.pem -nodes` (the PKCS#8
  `BEGIN PRIVATE KEY` block it writes is accepted as-is). A PEM without a private key
  block throws as well.
- **`authOptions.ca` is passed as `caCerts`**, so a server behind a private CA works
  without `DENO_CERT` / `--cert`.
- On Deno-based platforms that remove `Deno.createHttpClient`, the client throws an
  actionable error instead of sending uncertified requests; provide the transport via
  `conventions.customFetch` (see below) in that case. [Bunny Edge
  Scripting](https://bunny.net/edge-scripting/) keeps the API available — the client is
  verified end-to-end there (store + load against RavenDB Cloud over mTLS).
- **The Changes API and subscriptions are untested on Deno.** Both bypass
  `Deno.createHttpClient`: the Changes API opens a `ws` WebSocket and subscriptions a
  `node:tls` socket, each handed the certificate as Node `tls` options through Deno's
  Node compatibility layer. Only the fetch-based document/query APIs are verified
  end-to-end; run Changes API consumers and subscription workers on Node unless you
  have verified them on your Deno version.

An end-to-end smoke test lives in [`test/deno`](./test/deno).

## Bun

The client runs on [Bun](https://bun.com), including X.509 client-certificate
authentication with either a **PEM** bundle or a **PKCS#12 (PFX)** archive - configure
`authOptions` exactly like on Node.

```javascript
import { DocumentStore } from "ravendb";
import { readFileSync } from "node:fs";

const authOptions = {
    type: "pfx",
    certificate: readFileSync("client.pfx"), // a Buffer, as on Node
    password: "secret",                      // optional
    ca: readFileSync("ca.pem")               // optional, for a private CA
};

const store = new DocumentStore("https://a.free.example.ravendb.cloud", "MyDatabase", authOptions);
store.initialize();
```

Bun-specific notes:

- **A PEM certificate is presented through Bun's `tls` fetch option**, a PKCS#12 archive
  through a `node:https` transport the client installs for it. Bun's `fetch` silently
  ignores `tls.pfx` ([oven-sh/bun#41958](https://github.com/oven-sh/bun/issues/41958),
  [oven-sh/bun#17543](https://github.com/oven-sh/bun/issues/17543)), which would send the
  request uncertified; its `node:https` implementation does honour `pfx`
  ([oven-sh/bun#14417](https://github.com/oven-sh/bun/issues/14417)).
- **A PKCS#12 archive needs Bun 1.4.0 or newer.** Earlier versions present no client
  certificate on either transport, so the client throws an actionable error at
  `initialize()` instead of sending uncertified requests. Convert the archive with
  `openssl pkcs12 -in cert.pfx -out cert.pem -nodes` and use `type: "pem"` to stay on an
  older Bun.
- **HTTP decompression is off by default on Bun** (`conventions.useHttpDecompression`),
  unchanged by the above - the `node:https` transport asks for and decodes `gzip`, `deflate`, `br`
  (and `zstd` where the runtime's `zlib` has it)
  responses when you turn it on.
- **The Changes API does not work over TLS on Bun.** Bun replaces the `ws` package with
  its own WebSocket, which ignores the Node TLS options the client passes (certificate,
  `ca`, even `rejectUnauthorized`), so the connection fails the TLS handshake against a
  secured server. Run Changes API consumers on Node.

## Custom fetch: bring your own transport

On runtimes where the client cannot provide authentication itself,
`conventions.customFetch` replaces the transport with any fetch-compatible function.
The client calls it exactly like the global `fetch` — `customFetch(url, init)` — for
every HTTP request (document operations, queries, topology updates). Set it before
`initialize()`:

```javascript
const store = new DocumentStore(urls, database);
store.conventions.customFetch = myFetch; // e.g. a Cloudflare mtls_certificate binding's fetch
store.initialize();
```

When `customFetch` is set the client does not build an HTTP(S) agent and does not
require a certificate in `authOptions` — the supplied fetch owns connection handling
and authentication (mTLS, a relay with its own credentials, request signing, and so
on).

## Building

```bash
npm install
npm run prepare
```

## Running tests

```bash
# To run the suite, set the following environment variables:
# 
# - Location of RavenDB server binary:
# RAVENDB_TEST_SERVER_PATH="C:\\work\\test\\Server\\Raven.Server.exe" 
#
# - Certificate path for tests requiring a secure server:
# RAVENDB_TEST_SERVER_CERTIFICATE_PATH="C:\\work\\test\\cluster.server.certificate.pfx"
#
# - Certificate hostname: 
# RAVENDB_TEST_SERVER_HOSTNAME="a.nodejstest.development.run"
#
npm test 
```
