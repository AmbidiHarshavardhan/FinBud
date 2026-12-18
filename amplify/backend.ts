import { defineBackend } from "@aws-amplify/backend";
import { auth } from "./auth/resource";
import { data } from "./data/resource";
import { aiCoach } from "./functions/ai-coach/resource";

defineBackend({
  auth,
  data,
  aiCoach,
});
