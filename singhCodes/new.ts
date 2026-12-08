import { createServer } from "node:http";
import { createYoga } from "graphql-yoga";
import SchemaBuilder from "@pothos/core";


const builder = new SchemaBuilder({});

builder.queryType({});
builder.mutationType({});

interface Message {
  id: string;
  text: string;
}

const MESSAGES: Message[] = [
  { id: "1", text: "Hello World" },
  { id: "2", text: "GraphQL is simple" },
];

const MessageType = builder.objectRef<Message>("Message").implement({
  fields: (t) => ({
    id: t.exposeID("id"),
    text: t.exposeString("text"),
  }),
});

builder.queryField("message", (t) =>
  t.field({
    type: MessageType,
    nullable: true,
    args: { id: t.arg.string({ required: true }) },
    resolve: (_parent, args) => MESSAGES.find((m) => m.id === args.id) || null,
  })
);

builder.mutationField("createMessage", (t) =>
  t.field({
    type: MessageType,
    args: { text: t.arg.string({ required: true }) },
    resolve: (_parent, args) => {
      const newMessage = { id: String(MESSAGES.length + 1), text: args.text };
      return newMessage;
    },
  })
);

const schema = builder.toSchema();
const yoga = createYoga({ schema });
const server = createServer(yoga);

server.listen(4000, () => {
  console.log("🚀 Server ready at http://localhost:4000/graphql");
});
