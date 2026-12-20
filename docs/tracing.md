# Tracing

Plugin Factory records each factory run as an [OpenTelemetry](https://opentelemetry.io/) trace so operators can see what happened from intake through present.

This prototype derives traces from the same request and stage data the rest of the UI uses. A later runtime can emit the same span tree from the live pipeline.

## Conventions

| Concern | Convention |
| --- | --- |
| Trace model | OpenTelemetry Trace / Span |
| Propagation | [W3C Trace Context](https://www.w3.org/TR/trace-context/) `traceparent` (`00-{trace-id}-{span-id}-{flags}`) |
| Trace ID | 32 lowercase hex characters |
| Span ID | 16 lowercase hex characters |
| Span kinds | `SERVER`, `INTERNAL`, `CLIENT` |
| Span status | `UNSET`, `OK`, `ERROR` |
| Model calls | OpenTelemetry GenAI semantic conventions (`gen_ai.*`) |
| Logs | Correlated with `trace_id` and `span_id` |
| Export | OTLP/JSON (`resourceSpans`) |

Sampled traces use flags `01`.

## What one trace contains

One factory run is one trace. The root span is `factory.run` (`SERVER`). Child spans follow the pipeline:

```
factory.run
├── factory.stage.intake
├── factory.stage.clarify
│   ├── gen_ai.chat clarifier
│   └── factory.human.wait          (while answers are outstanding)
├── factory.stage.plan
│   └── gen_ai.chat planner
├── factory.stage.generate
│   ├── gen_ai.chat generator
│   └── factory.repo.patch
├── factory.stage.verify
│   ├── factory.verify.attempt.1
│   │   └── factory.check.*.attempt.1
│   ├── gen_ai.chat repair.1
│   └── factory.verify.attempt.2
└── factory.stage.present
```

A later factory run of the same request is a new trace. The root span links to the previous run (`factory.link.kind=previous_run`).

## Attributes

Resource attributes identify the service:

- `service.name` = `plugin-factory`
- `service.namespace` = `formflow`
- `service.version`
- `deployment.environment` = `prototype`

Factory attributes use a `factory.*` prefix, for example `factory.run.id`, `factory.stage`, `factory.check.name`, `factory.repair.attempt`, `factory.cost.usd`.

Model spans include:

- `gen_ai.operation.name`
- `gen_ai.provider.name` / `gen_ai.system`
- `gen_ai.request.model`
- `gen_ai.usage.input_tokens`
- `gen_ai.usage.output_tokens`

Failed spans record an OpenTelemetry `exception` event with `exception.type` and `exception.message`. Check findings are span events with file, line, rule, and severity.

## Screens

| Route | What it shows |
| --- | --- |
| `/traces` | Searchable list of traces by status, title, trace ID, or run ID |
| `/traces/:id` | Waterfall, span inspector, correlated logs, resource, OTLP JSON |
| `/runs/:id?tab=trace` | The same waterfall on the request |

`/traces/:id` accepts a trace ID, a run ID, or a full `traceparent` header.

## Related files

| File | Role |
| --- | --- |
| `src/lib/trace.ts` | ID helpers, span tree derivation, log correlation, OTLP export |
| `src/lib/types.ts` | Trace, span, event, and log types |
| `src/lib/data.ts` | Read accessors for the mock catalog |
