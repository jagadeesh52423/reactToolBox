'use client';
import Menu, { MENU_ITEM } from './Menu';

interface SampleDiagramsProps {
  onSelectSample: (code: string) => void;
}

interface SampleDiagram {
  name: string;
  code: string;
}

export const SAMPLE_DIAGRAMS: SampleDiagram[] = [
  {
    name: "Service architecture",
    code: `flowchart LR
  subgraph Orders[Orders service]
    API[Orders API]
    Worker[Order worker]
  end
  Web[Storefront] --> Gateway[API gateway]
  Gateway -->|HTTPS| API
  Queue[Job queue] -->|Jobs| Worker
  Orders -->|SQL| DB[(Orders database)]
  Orders -.-> Metrics[Metrics]`
  },
  {
    name: "Order review",
    code: `flowchart TB
  subgraph User["Customer — web"]
    A["<b>Submit order</b><br/>Review cart"]
  end
  subgraph Service["Orders — API"]
    B{"In stock?"}
    C["Confirm order"]
    D["Notify customer"]
  end
  subgraph Warehouse["Warehouse"]
    E["Pack items"]
  end
  A --> B
  B -->|Yes| C
  B -->|No| D
  C --> E
  style B fill:#f6e3dc,stroke:#bf4520`
  },
  {
    name: "Service request",
    code: `sequenceDiagram
  participant App as Storefront<br/>web
  participant API as Orders<br/>API
  participant DB as Database
  App->>API: Create order
  API->>DB: Save order
  DB-->>API: Order ID
  API-->>App: Confirmation
  %% @highlight API
  %% @accent 2
  %% @footer The confirmation includes the new order ID.`
  },
  {
    name: "Order states",
    code: `stateDiagram-v2
  direction LR
  [*] --> OPEN: Created
  OPEN --> PAID: Capture
  OPEN --> CANCELLED: Cancel
  OPEN --> FAILED: Declined
  state "Open<br/>Awaiting payment" as OPEN
  %% @highlight PAID
  %% @dashed FAILED`
  },
  {
    name: "Order tables",
    code: `erDiagram
  orders {
    uuid id PK
    timestamp3 created_at
  }
  items {
    uuid id PK
    uuid order_id FK
    integer quantity
  }
  orders ||--o{ items : contains
  %% @schema sales`
  },
  {
    name: "Decision Tree",
    code: `graph TD
    A([Start]) --> B[Fetch data from API]
    B --> C{Response OK?}
    C -->|Yes| D[Process data]
    C -->|No| E[Log error & retry]
    D --> F[Save to database]
    F --> G([End])
    E -.-> B`
  },
  {
    name: "Sequence Diagram",
    code: `sequenceDiagram
    Alice->>Bob: Hello Bob
    Bob-->>Alice: Hi Alice!`
  },
  {
    name: "Class Diagram",
    code: `classDiagram
    class Animal {
      +String name
      +makeSound()
    }
    class Dog {
      +bark()
    }
    Animal <|-- Dog`
  },
  {
    name: "Simple Entity Diagram",
    code: `erDiagram
    CUSTOMER ||--o{ ORDER : places`
  },
  {
    name: "Gantt Chart",
    code: `gantt
    title Project Schedule
    dateFormat YYYY-MM-DD
    section Planning
    Design     : a1, 2023-01-01, 10d
    section Development
    Coding     : a2, after a1, 15d`
  }
];

export default function SampleDiagrams({ onSelectSample }: SampleDiagramsProps) {
  return (
    <Menu button="Samples">
      {close => SAMPLE_DIAGRAMS.map(sample => (
        <button key={sample.name} type="button" className={MENU_ITEM} onClick={() => { close(); onSelectSample(sample.code); }}>
          {sample.name}
        </button>
      ))}
    </Menu>
  );
}
