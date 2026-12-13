import { InMemoryArcadeStore } from "../memory-store";
import { describeStoreContract } from "./store-contract";

describeStoreContract("in memory", () => new InMemoryArcadeStore());
