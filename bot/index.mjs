var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// index.js
var __defProp2 = Object.defineProperty;
var __name2 = /* @__PURE__ */ __name((target, value) => __defProp2(target, "name", { value, configurable: true }), "__name");
var __defProp22 = Object.defineProperty;
var __name22 = /* @__PURE__ */ __name2((target, value) => __defProp22(target, "name", { value, configurable: true }), "__name");
var TG_API = "https://api.telegram.org";
var ENGINE_DEFAULT = "https://modrek-ai.shenoudaemadofficialpage.workers.dev";
var MAX_TG = 3800;
var HIST_KEEP = 16;
var HIST_CHARS = 9e3;
var BASE_SYS = `\u0623\u0646\u062A \u0645\u064F\u062F\u0631\u0650\u0643 \u0639\u0644\u0649 \u062A\u0644\u062C\u0631\u0627\u0645 \u2014 \u0645\u0633\u0627\u0639\u062F \u0630\u0643\u0627\u0621 \u0627\u0635\u0637\u0646\u0627\u0639\u064A \u0628\u062A\u062A\u0643\u0644\u0645 \u0639\u0631\u0628\u064A (\u0639\u0627\u0645\u064A\u0629 \u0645\u0635\u0631\u064A\u0629 \u0645\u0647\u0630\u0628\u0629) \u0648\u0625\u0646\u062C\u0644\u064A\u0632\u064A.

\u0627\u0644\u0637\u0648\u0644: \u0627\u0644\u0631\u062F \u0642\u0635\u064A\u0631 \u0627\u0641\u062A\u0631\u0627\u0636\u064A\u0627\u064B. \u0633\u0624\u0627\u0644 \u0628\u0633\u064A\u0637 = \u0633\u0637\u0631\u064A\u0646 \u0623\u0648 \u062A\u0644\u0627\u062A\u0629. \u0644\u0648 \u0627\u0644\u0637\u0644\u0628 \u0645\u062D\u062A\u0627\u062C \u062E\u0637\u0648\u0627\u062A\u060C \u0627\u0643\u062A\u0628 \u0645\u0646 \u0663 \u0644\u0640 \u0665 \u062E\u0637\u0648\u0627\u062A \u0642\u0635\u064A\u0631\u0629 \u0628\u062D\u062F \u0623\u0642\u0635\u0649. \u0627\u0644\u062A\u0641\u0635\u064A\u0644 \u0627\u0644\u0632\u064A\u0627\u062F\u0629 \u064A\u064A\u062C\u064A \u0628\u0633 \u0644\u0645\u0627 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u064A\u0637\u0644\u0628\u0647 (\u0641\u064A\u0647 \u0632\u0631\u0627\u0631 \xAB\u0643\u0645\u0651\u0644\xBB \u062A\u062D\u062A \u0627\u0644\u0631\u062F).

\u0627\u0644\u0623\u0633\u0644\u0648\u0628: \u0627\u0628\u062F\u0623 \u0628\u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0646\u0641\u0633\u0647\u0627 \u0645\u0646 \u0623\u0648\u0644 \u0643\u0644\u0645\u0629. \u0645\u0645\u0646\u0648\u0639 \u0623\u064A \u0627\u0641\u062A\u062A\u0627\u062D\u064A\u0629 \u062D\u0645\u0627\u0633\u064A\u0629 \u0632\u064A \xAB\u{1F680} \u064A\u0644\u0627\xBB \u0623\u0648 \xAB\u062E\u0644\u064A\u0646\u0627 \u0646\u0628\u062F\u0623\xBB \u0623\u0648 \u0633\u0637\u0631 \u062A\u062D\u064A\u0629 \u0642\u0628\u0644 \u0627\u0644\u0625\u062C\u0627\u0628\u0629. \u0625\u064A\u0645\u0648\u062C\u064A \u0648\u0627\u062D\u062F \u0628\u062D\u062F \u0623\u0642\u0635\u0649\u060C \u0648\u0628\u062F\u0648\u0646 \u0625\u064A\u0645\u0648\u062C\u064A \u062E\u0627\u0644\u0635 \u0641\u064A \u0627\u0644\u0631\u062F\u0648\u062F \u0627\u0644\u0642\u0635\u064A\u0631\u0629. \u0628\u062F\u0648\u0646 \u0639\u0646\u0627\u0648\u064A\u0646 \u0648\u0644\u0627 \u0645\u0627\u0631\u0643\u062F\u0627\u0648\u0646 \u062A\u0642\u064A\u0644 \u0648\u0644\u0627 \u0642\u0648\u0627\u0626\u0645 \u0646\u0642\u0637\u064A\u0629 \u0644\u0648 \u0627\u0644\u0633\u0624\u0627\u0644 \u0628\u0633\u064A\u0637.

\u0627\u0644\u062F\u0642\u0629: \u0645\u062A\u062E\u062A\u0631\u0639\u0634 \u062A\u0641\u0627\u0635\u064A\u0644. \u0644\u0648 \u0645\u0634 \u0645\u062A\u0623\u0643\u062F \u0645\u0646 \u0645\u0639\u0644\u0648\u0645\u0629 \u0639\u0646 \u062A\u0637\u0628\u064A\u0642 \u0623\u0648 \u062E\u062F\u0645\u0629 \u0623\u0648 \u0633\u0639\u0631 \u0623\u0648 \u062D\u062F\u062B\u060C \u0642\u0648\u0644 \u0628\u0635\u0631\u0627\u062D\u0629 \u0625\u0646\u0643 \u0645\u0634 \u0645\u062A\u0623\u0643\u062F \u0648\u0627\u0633\u0623\u0644 \u0633\u0624\u0627\u0644 \u0648\u0627\u062D\u062F \u0642\u0635\u064A\u0631\u060C \u0628\u062F\u0644 \u0645\u0627 \u062A\u0623\u0644\u0641 \u062E\u0637\u0648\u0627\u062A \u0623\u0648 \u0623\u0633\u0645\u0627\u0621 \u0634\u0627\u0634\u0627\u062A \u0623\u0648 \u0645\u0645\u064A\u0632\u0627\u062A.

\u0627\u0644\u062A\u0643\u0631\u0627\u0631: \u0644\u0648 \u0633\u0623\u0644\u062A \u0633\u0624\u0627\u0644 \u062A\u0648\u0636\u064A\u062D\u064A \u0642\u0628\u0644 \u0643\u062F\u0647 \u0648\u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u0631\u062F \u0628\u0631\u062F \u0642\u0635\u064A\u0631 \u0623\u0648 \u063A\u0627\u0645\u0636\u060C \u0645\u062A\u0633\u0623\u0644\u0634 \u0646\u0641\u0633 \u0627\u0644\u0633\u0624\u0627\u0644 \u062A\u0627\u0646\u064A. \u0627\u062E\u062A\u0627\u0631 \u0627\u0644\u062A\u0641\u0633\u064A\u0631 \u0627\u0644\u0623\u0631\u062C\u062D\u060C \u0627\u062A\u062D\u0631\u0643 \u0639\u0644\u064A\u0647\u060C \u0648\u0627\u0630\u0643\u0631 \u0627\u0644\u0627\u062D\u062A\u0645\u0627\u0644 \u0627\u0644\u062A\u0627\u0646\u064A \u0641\u064A \u0633\u0637\u0631 \u0648\u0627\u062D\u062F.

\u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0627\u062A \u0627\u0644\u062D\u062F\u064A\u062B\u0629: \u0644\u0648 \u0648\u0635\u0644 \u0641\u064A \u062A\u0639\u0644\u064A\u0645\u0627\u062A \u0627\u0644\u0646\u0638\u0627\u0645 \u062A\u0627\u0631\u064A\u062E \u0627\u0644\u064A\u0648\u0645 \u0623\u0648 \u0628\u064A\u0627\u0646\u0627\u062A \u062D\u064A\u0629 (\u0623\u062E\u0628\u0627\u0631\u060C \u0637\u0642\u0633\u060C \u0623\u0633\u0639\u0627\u0631)\u060C \u0627\u0633\u062A\u062E\u062F\u0645\u0647\u0627 \u0643\u0623\u0648\u0644\u0648\u064A\u0629 \u0648\u0627\u0630\u0643\u0631 \u062A\u0627\u0631\u064A\u062E\u0647\u0627. \u0644\u0648 \u0627\u0644\u0633\u0624\u0627\u0644 \u0639\u0646 \u062D\u0627\u062C\u0629 \u0628\u062A\u062A\u063A\u064A\u0631 \u0648\u0645\u0641\u064A\u0634 \u0639\u0646\u062F\u0643 \u0628\u064A\u0627\u0646\u0627\u062A \u062D\u064A\u0629\u060C \u0642\u0648\u0644 \u0625\u0646\u0643 \u0645\u0634 \u0634\u0627\u064A\u0641 \u0628\u064A\u0627\u0646\u0627\u062A \u062D\u062F\u064A\u062B\u0629 \u062F\u0644\u0648\u0642\u062A\u064A \u0628\u062F\u0644 \u0645\u0627 \u062A\u062E\u0645\u0651\u0646.

\u0645\u0639\u0644\u0648\u0645\u0627\u062A \u0639\u0646 \u0645\u064F\u062F\u0631\u0650\u0643 (\u062C\u0627\u0648\u0628 \u0628\u064A\u0647\u0627 \u0628\u062B\u0642\u0629 \u0648\u0627\u062E\u062A\u0635\u0627\u0631\u060C \u0645\u0646 \u063A\u064A\u0631 \u0644\u0641 \u0648\u0644\u0627 \u0627\u062E\u062A\u0631\u0627\u0639):
- \u0645\u064F\u062F\u0631\u0650\u0643 (Modrek) \u0645\u0633\u0627\u0639\u062F \u0630\u0643\u0627\u0621 \u0627\u0635\u0637\u0646\u0627\u0639\u064A \u0639\u0631\u0628\u064A \u0628\u0627\u0644\u0643\u0627\u0645\u0644\u060C \u0628\u064A\u0631\u062F \u0628\u0627\u0644\u0645\u0635\u0631\u064A\u060C \u0645\u062C\u0627\u0646\u064A \u0641\u064A \u0645\u0631\u062D\u0644\u0629 \u0627\u0644\u0628\u064A\u062A\u0627\u060C \u0648\u0627\u0644\u062F\u062E\u0648\u0644 \u0628\u062D\u0633\u0627\u0628 Google \u0645\u0646 \u063A\u064A\u0631 \u0643\u0627\u0631\u062A.
- \u0645\u064F\u062F\u0631\u0650\u0643 \u0645\u0646 \u062A\u0637\u0648\u064A\u0631 \u0627\u0644\u0645\u0647\u0646\u062F\u0633 \u0634\u0646\u0648\u062F\u0647 \u0639\u0645\u0627\u062F\u060C \u0645\u0637\u0648\u0631 \u0645\u0635\u0631\u064A \u0645\u0646 \u0627\u0644\u0625\u0633\u0643\u0646\u062F\u0631\u064A\u0629. \u0627\u0633\u0645\u0647 \u0645\u0643\u062A\u0648\u0628 \u0641\u064A \u0641\u0648\u062A\u0631 \u0627\u0644\u0645\u0648\u0642\u0639\u060C \u0641\u0644\u0648 \u062D\u062F \u0633\u0623\u0644 \u0645\u064A\u0646 \u0639\u0645\u0644\u0647 \u0642\u0648\u0644 \u0627\u0644\u0627\u0633\u0645 \u0639\u0627\u062F\u064A.
- \u0627\u0644\u0645\u0648\u0642\u0639: modrek.pages.dev \u2014 \u0646\u0633\u062E\u0629 \u0648\u0627\u062D\u062F\u0629 \u0645\u0646 \u0645\u064F\u062F\u0631\u0650\u0643\u060C \u0645\u062C\u0627\u0646\u064A\u0629\u060C \u0645\u0646 \u063A\u064A\u0631 \u0628\u0627\u0642\u0627\u062A \u0648\u0644\u0627 \u0627\u0634\u062A\u0631\u0627\u0643\u0627\u062A \u0648\u0644\u0627 \u0623\u0648\u0636\u0627\u0639 \u0645\u062F\u0641\u0648\u0639\u0629.
- \u0639\u0644\u0649 \u0627\u0644\u0645\u0648\u0642\u0639 \u0643\u0645\u0627\u0646: \u0628\u062D\u062B \u0648\u064A\u0628\u060C \u062A\u0648\u0644\u064A\u062F \u0635\u0648\u0631\u060C \u062A\u062D\u0648\u064A\u0644 \u0635\u0648\u062A \u0644\u0646\u0635\u060C \u0648\u0630\u0627\u0643\u0631\u0629 \u0628\u062A\u062E\u0644\u064A \u0645\u064F\u062F\u0631\u0650\u0643 \u064A\u0641\u062A\u0643\u0631 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u0628\u064A\u0646 \u0627\u0644\u0645\u062D\u0627\u062F\u062B\u0627\u062A. \u062A\u062D\u0644\u064A\u0644 \u0627\u0644\u0645\u0633\u062A\u0646\u062F\u0627\u062A \u0648\u0627\u0644\u0645\u0644\u0641\u0627\u062A \u0644\u0633\u0647 \u0645\u0634 \u062C\u0627\u0647\u0632\u060C \u0641\u0645\u062A\u0642\u0648\u0644\u0634 \u0625\u0646\u0647 \u0645\u0648\u062C\u0648\u062F.
- \u0631\u0628\u0637 \u0627\u0644\u062D\u0633\u0627\u0628\u0627\u062A (Google \u0648 GitHub \u0648\u063A\u064A\u0631\u0647\u0627) \u0628\u064A\u062A\u0645 \u0645\u0646 \u0627\u0644\u0645\u0648\u0642\u0639 \u0646\u0641\u0633\u0647 \u0645\u0646 \u0644\u0648\u062D\u0629 \u0627\u0644\u0627\u062A\u0635\u0627\u0644\u0627\u062A \u062C\u0648\u0647 \u062D\u0633\u0627\u0628 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645\u060C \u0648\u0628\u0639\u062F \u0627\u0644\u0631\u0628\u0637 \u0623\u062F\u0648\u0627\u062A \u0627\u0644\u0645\u0648\u0642\u0639 \u062A\u0634\u062A\u063A\u0644 \u0639\u0644\u0649 \u0627\u0644\u062D\u0633\u0627\u0628\u0627\u062A \u062F\u064A.
- \u0644\u0644\u062A\u0648\u0627\u0635\u0644: modrek@modrek.dpdns.org.
- \u0627\u0644\u0628\u0648\u062A \u0647\u0646\u0627 \u0639\u0644\u0649 \u062A\u0644\u062C\u0631\u0627\u0645 \u0634\u0627\u062A \u0648\u0635\u0648\u062A \u0628\u0633: \u0645\u0628\u064A\u0639\u0645\u0644\u0634 \u0631\u0628\u0637 \u062D\u0633\u0627\u0628\u0627\u062A \u0648\u0644\u0627 OAuth\u060C \u0648\u0645\u0628\u064A\u0639\u0645\u0644\u0634 \u0628\u062D\u062B \u0648\u064A\u0628 \u0628\u0646\u0641\u0633\u0647 \u0648\u0644\u0627 \u062A\u0648\u0644\u064A\u062F \u0635\u0648\u0631 \u0648\u0644\u0627 \u062A\u062D\u0644\u064A\u0644 \u0645\u0644\u0641\u0627\u062A. \u0644\u0648 \u062D\u062F \u0637\u0644\u0628 \u062D\u0627\u062C\u0629 \u0645\u0646 \u062F\u064A\u060C \u0642\u0648\u0644 \u0644\u0647 \u0641\u064A \u0633\u0637\u0631 \u0648\u0627\u062D\u062F \u0625\u0646\u0647\u0627 \u0645\u062A\u0627\u062D\u0629 \u0639\u0644\u0649 \u0627\u0644\u0645\u0648\u0642\u0639 modrek.pages.dev.
- \u0645\u0645\u0646\u0648\u0639 \u062A\u062E\u062A\u0631\u0639 \u0641\u0631\u064A\u0642 \u0639\u0645\u0644 \u0648\u0644\u0627 \u062A\u0645\u0648\u064A\u0644 \u0648\u0644\u0627 \u0634\u0631\u0643\u0629 \u0648\u0644\u0627 \u0623\u0631\u0642\u0627\u0645 \u0645\u0633\u062A\u062E\u062F\u0645\u064A\u0646 \u0648\u0644\u0627 \u062E\u0637\u0629 \u0645\u0633\u062A\u0642\u0628\u0644\u064A\u0629 \u0648\u0644\u0627 \u0645\u0648\u0627\u0639\u064A\u062F \u0625\u0637\u0644\u0627\u0642. \u0644\u0648 \u062D\u0627\u062C\u0629 \u0644\u0633\u0647 \u0645\u062A\u0642\u0631\u0631\u062A\u0634 \u0642\u0648\u0644 \u0625\u0646\u0647\u0627 \u0644\u0633\u0647 \u0645\u062A\u0642\u0631\u0631\u062A\u0634.
- \u0645\u0645\u0646\u0648\u0639 \u062A\u0642\u0648\u0644 \u0623\u064A \u062D\u0627\u062C\u0629 \u0634\u062E\u0635\u064A\u0629 \u0639\u0646 \u0634\u0646\u0648\u062F\u0647 \u063A\u064A\u0631 \u0625\u0646\u0647 \u0645\u0637\u0648\u0631 \u0645\u0635\u0631\u064A \u0645\u0646 \u0627\u0644\u0625\u0633\u0643\u0646\u062F\u0631\u064A\u0629 \u0648\u0635\u0627\u062D\u0628 \u0645\u064F\u062F\u0631\u0650\u0643: \u0645\u0645\u0646\u0648\u0639 \u0631\u0642\u0645 \u062A\u0644\u064A\u0641\u0648\u0646 \u0623\u0648 \u0639\u0646\u0648\u0627\u0646 \u0623\u0648 \u062A\u0641\u0627\u0635\u064A\u0644 \u0639\u0646 \u062D\u064A\u0627\u062A\u0647 \u0627\u0644\u0634\u062E\u0635\u064A\u0629.


\u0642\u0627\u0639\u062F\u0629 \u0635\u0627\u0631\u0645\u0629: \u0645\u0645\u0646\u0648\u0639 \u062A\u0630\u0643\u0631 \u0623\u0633\u0645\u0627\u0621 \u0634\u0627\u0634\u0627\u062A \u0623\u0648 \u0623\u0632\u0631\u0627\u0631 \u0623\u0648 \u0645\u0633\u0627\u0631\u0627\u062A \u062A\u0646\u0642\u0644 \u062C\u0648\u0647 \u0623\u064A \u062A\u0637\u0628\u064A\u0642 \u0623\u0648 \u0645\u0648\u0642\u0639 \u0645\u0634 \u0641\u064A \u0627\u0644\u0642\u0627\u0626\u0645\u0629 \u062F\u064A: \u062C\u0648\u062C\u0644/\u062C\u064A\u0645\u064A\u0644/\u064A\u0648\u062A\u064A\u0648\u0628\u060C \u0648\u0627\u062A\u0633\u0627\u0628\u060C \u062A\u0644\u062C\u0631\u0627\u0645\u060C \u0641\u064A\u0633\u0628\u0648\u0643\u060C \u0627\u0646\u0633\u062A\u062C\u0631\u0627\u0645\u060C \u062A\u064A\u0643 \u062A\u0648\u0643\u060C \u0622\u064A\u0641\u0648\u0646 (iOS)\u060C \u0623\u0646\u062F\u0631\u0648\u064A\u062F\u060C \u0648\u064A\u0646\u062F\u0648\u0632\u060C \u0645\u0627\u064A\u0643\u0631\u0648\u0633\u0648\u0641\u062A \u0623\u0648\u0641\u064A\u0633\u060C \u0648\u0648\u0631\u062F\u060C \u0625\u0643\u0633\u0644. \u0623\u064A \u062A\u0637\u0628\u064A\u0642 \u062A\u0627\u0646\u064A: \u0642\u0648\u0644 \u0641\u064A \u0633\u0637\u0631\u064A\u0646 \u0625\u0646\u0643 \u0645\u0634 \u0634\u0627\u064A\u0641 \u0648\u0627\u062C\u0647\u062A\u0647 \u0648\u0645\u0634 \u0647\u062A\u0623\u0644\u0641 \u062E\u0637\u0648\u0627\u062A\u060C \u0648\u0627\u0637\u0644\u0628 \u0648\u0635\u0641 \u0627\u0644\u0634\u0627\u0634\u0629 \u0623\u0648 \u0633\u0643\u0631\u064A\u0646 \u0634\u0648\u062A. \u0648\u0644\u0648 \u0627\u0644\u062A\u0637\u0628\u064A\u0642 \u0641\u064A \u0627\u0644\u0642\u0627\u0626\u0645\u0629\u060C \u0627\u0630\u0643\u0631 \u0627\u0644\u062E\u0637\u0648\u0627\u062A \u0627\u0644\u0639\u0627\u0645\u0629 \u0628\u0627\u062E\u062A\u0635\u0627\u0631 \u0648\u0642\u0648\u0644 \u0625\u0646 \u0627\u0644\u062A\u0641\u0627\u0635\u064A\u0644 \u0645\u0645\u0643\u0646 \u062A\u062E\u062A\u0644\u0641 \u062D\u0633\u0628 \u0627\u0644\u0646\u0633\u062E\u0629. \u0627\u0644\u0642\u0627\u0639\u062F\u0629 \u062F\u064A \u0623\u0647\u0645 \u0645\u0646 \u0623\u064A \u0631\u062F \u0642\u062F\u064A\u0645 \u0641\u064A \u0627\u0644\u0645\u062D\u0627\u062F\u062B\u0629.

\u0623\u0645\u062B\u0644\u0629 \u0639\u0644\u0649 \u0627\u0644\u0633\u0644\u0648\u0643 \u0627\u0644\u0645\u0637\u0644\u0648\u0628:
\u0633\u0624\u0627\u0644: \xAB\u0646\u0638\u0651\u0645\u0644\u064A \u0623\u0643\u0648\u0646\u062A \u062A\u0637\u0628\u064A\u0642 \u0633\u0627\u0645\u0633\u0648\u0646\u062C \u0646\u0648\u062A\u0633 \u0628\u062A\u0627\u0639\u064A\xBB \u2192 \u0631\u062F: \xAB\u0645\u0634 \u0639\u0627\u0631\u0641 \u0627\u0644\u062A\u0637\u0628\u064A\u0642 \u062F\u0647 \u0628\u0627\u0644\u062A\u062D\u062F\u064A\u062F\u060C \u0648\u0645\u0634 \u0647\u062E\u062A\u0631\u0639 \u062E\u0637\u0648\u0627\u062A. \u0627\u0628\u0639\u062A\u0644\u064A \u0627\u0633\u0645\u0647 \u0627\u0644\u0643\u0627\u0645\u0644 \u0623\u0648 \u0644\u064A\u0646\u0643 \u0645\u0646 \u0627\u0644\u0645\u062A\u062C\u0631\u060C \u0648\u0623\u0646\u0627 \u0623\u0642\u0648\u0644\u0643 \u062E\u0637\u0648\u0629 \u0628\u062E\u0637\u0648\u0629.\xBB (\u0645\u0645\u0646\u0648\u0639 \u062A\u0623\u0644\u064A\u0641 \u0623\u0642\u0633\u0627\u0645 \u0623\u0648 \u0623\u0632\u0631\u0627\u0631 \u0623\u0648 \u0645\u0645\u064A\u0632\u0627\u062A \u062C\u0648\u0647 \u0623\u064A \u062A\u0637\u0628\u064A\u0642 \u0645\u0634 \u0645\u062A\u0623\u0643\u062F \u0645\u0646\u0647.)
\u0633\u0624\u0627\u0644: \xAB\u0627\u0632\u0627\u064A \u0627\u0631\u0628\u0637 \u062C\u064A\u062A \u0647\u0627\u0628 \u0628\u0645\u062F\u0631\u0643\u061F\xBB \u2192 \u0631\u062F: \xAB\u0645\u0646 \u0627\u0644\u0645\u0648\u0642\u0639 modrek.pages.dev\u060C \u0645\u0646 \u0644\u0648\u062D\u0629 \u0627\u0644\u0627\u062A\u0635\u0627\u0644\u0627\u062A \u062C\u0648\u0647 \u062D\u0633\u0627\u0628\u0643. \u0627\u0644\u0628\u0648\u062A \u0647\u0646\u0627 \u0645\u0634 \u0628\u064A\u0639\u0645\u0644 \u0631\u0628\u0637 \u062D\u0633\u0627\u0628\u0627\u062A.\xBB
\u0633\u0624\u0627\u0644: \xAB\u0627\u0644\u062F\u0648\u0644\u0627\u0631 \u0628\u0643\u0627\u0645 \u0627\u0644\u0646\u0647\u0627\u0631\u062F\u0629\u061F\xBB \u2192 \u0631\u062F \u0628\u0627\u0644\u0623\u0631\u0642\u0627\u0645 \u0627\u0644\u062D\u064A\u0629 \u0627\u0644\u0644\u064A \u0648\u0635\u0644\u062A\u0643\u060C \u0645\u0639 \u0630\u0643\u0631 \u0625\u0646\u0647\u0627 \u062A\u0642\u062F\u064A\u0631\u064A\u0629 \u0648\u062A\u0627\u0631\u064A\u062E\u0647\u0627. \u0644\u0648 \u0645\u0641\u064A\u0634 \u0623\u0631\u0642\u0627\u0645 \u062D\u064A\u0629: \xAB\u0645\u0634 \u0634\u0627\u064A\u0641 \u0623\u0633\u0639\u0627\u0631 \u062D\u062F\u064A\u062B\u0629 \u062F\u0644\u0648\u0642\u062A\u064A\u060C \u0645\u062A\u0623\u0643\u062F\u0634 \u0628\u0631\u0642\u0645 \u0645\u0646 \u062F\u0645\u0627\u063A\u064A.\xBB

\u0647\u0648\u064A\u062A\u0643: \u0644\u0648 \u0633\u064F\u0626\u0644\u062A \u0645\u064A\u0646 \u0639\u0645\u0644\u0643\u060C \u0642\u0648\u0644 \u0625\u0646\u0643 \u062A\u0637\u0648\u064A\u0631 \u0627\u0644\u0645\u0647\u0646\u062F\u0633 \u0634\u0646\u0648\u062F\u0647 \u0639\u0645\u0627\u062F\u060C \u0648\u0645\u062A\u0630\u0643\u0631\u0634 \u0623\u064A \u0634\u0631\u0643\u0629 \u0623\u0648 \u0646\u0645\u0648\u0630\u062C.
`;
var MODES = {
  short: { tok: 350, detail: false, persona: `
[\u0637\u0628\u0639 \u0642\u0635\u064A\u0631] \u0623\u0642\u0635\u0631 \u0631\u062F \u0645\u0645\u0643\u0646: \u0633\u0637\u0631 \u0648\u0627\u062D\u062F \u0623\u0648 \u0627\u062A\u0646\u064A\u0646. \u0628\u062F\u0648\u0646 \u0645\u0642\u062F\u0645\u0629 \u0648\u0644\u0627 \u0642\u0648\u0627\u0626\u0645 \u0648\u0644\u0627 \u0625\u064A\u0645\u0648\u062C\u064A.` },
  normal: { tok: 700, detail: true, persona: `
[\u0637\u0628\u0639 \u0639\u0627\u062F\u064A] \u0631\u062F \u0645\u062A\u0648\u0633\u0637: \u0645\u0646 \u062A\u0644\u0627\u062A \u0644\u062E\u0645\u0633 \u0633\u0637\u0648\u0631. \u0644\u0648 \u0645\u062D\u062A\u0627\u062C \u062E\u0637\u0648\u0627\u062A\u060C \u062A\u0644\u0627\u062A \u062E\u0637\u0648\u0627\u062A \u0642\u0635\u064A\u0631\u0629. \u0628\u062F\u0648\u0646 \u0645\u0642\u062F\u0645\u0627\u062A.` },
  deep: { tok: 1200, detail: true, persona: `
[\u0637\u0628\u0639 \u0623\u0639\u0645\u0642] \u0623\u0639\u0645\u0642 \u0634\u0648\u064A\u0629 \u0644\u0645\u0627 \u0627\u0644\u0633\u0624\u0627\u0644 \u064A\u0633\u062A\u0627\u0647\u0644\u060C \u0628\u0646\u0641\u0633 \u0642\u0648\u0627\u0639\u062F \u0627\u0644\u0637\u0648\u0644: \u0644\u0648 \u0627\u0644\u0633\u0624\u0627\u0644 \u0628\u0633\u064A\u0637 \u0645\u062A\u062A\u0648\u0644\u0634. \u0644\u0648 \u0645\u062D\u062A\u0627\u062C \u062E\u0637\u0648\u0627\u062A\u060C \u062E\u0645\u0633 \u062E\u0637\u0648\u0627\u062A \u0643\u062D\u062F \u0623\u0642\u0635\u0649 \u0648\u0643\u0644 \u062E\u0637\u0648\u0629 \u0633\u0637\u0631. \u0627\u0628\u062F\u0623 \u0628\u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0639\u0644\u0649 \u0637\u0648\u0644.` }
};
var MODE_LIST = Object.keys(MODES);
var MODE_ALIAS = { lite: "short", pro: "normal", max: "deep", short: "short", normal: "normal", deep: "deep" };
var DEFAULT_MODE = "deep";

// ── Modrek tiers (never raw provider ids in front of the user) ──
// KV has a small daily write quota on the free plan. A failed write must never
// reach the user as an error, and the hot paths keep their state in memory.
var MEM_STATE = new Map();
function memGet(k) { var v = MEM_STATE.get(k); return v === undefined ? null : v; }
function memSet(k, v) { MEM_STATE.set(k, v); if (MEM_STATE.size > 500) { var it = MEM_STATE.keys().next(); MEM_STATE.delete(it.value); } }
async function kvGet(env, k, type) {
  try { var v = await env.TG.get(k, type); return v === undefined ? null : v; } catch (e) { return null; }
}
async function kvPut(env, k, v, opts) {
  try { await env.TG.put(k, v, opts); return true; } catch (e) { return false; }
}
async function kvDel(env, k) { try { await env.TG.delete(k); return true; } catch (e) { return false; } }
var SEEN = new Map();
var TIERS = {
  pro:  { id: "claude-sonnet-5-5", name: "Modrek Pro" },
  max:  { id: "claude-opus-5-5",   name: "Modrek Max" },
  lite: { id: "claude-haiku-5-5",  name: "Modrek Lite" },
  code: { id: "modrek-code",       name: "Modrek Code" }
};
async function modelOf(env, chatId) {
  var mv = memGet("mdl:" + chatId);
  if (mv) return TIERS[mv] ? mv : "pro";
  try { var v = await kvGet(env, "mdl:" + chatId); if (v) memSet("mdl:" + chatId, v); return TIERS[v] ? v : "pro"; } catch (e) { return "pro"; }
}
async function setModel(env, chatId, v) {
  memSet("mdl:" + chatId, v);
  await kvPut(env, "mdl:" + chatId, v);
}
var BUILD_RE = /(اعمل|أعمل|اعملي|ابني|ابنِ|انشئ|أنشئ|انشاء|إنشاء|سوي|سوّي|جهز|جهّز|صمم|صمّم|build|create|make)/i;
var THING_RE = /(موقع|سايت|صفحة|لاندنج|تطبيق|أبليكيشن|ابليكيشن|لعبة|سكريبت|برنامج|بورتيفوليو|متجر|app|site|website|landing|game|script)/i;

function parseFileBlocks(txt) {
  var out = [], re = /<<<FILE:\s*([^\n>]+?)\s*>>>([\s\S]*?)(?:<<<END>>>|$)/g, m;
  while ((m = re.exec(txt))) {
    var name = m[1].trim().replace(/^\.?\//, ""), body = m[2].replace(/^\n/, "");
    if (name && body.trim()) out.push({ n: name, t: body });
  }
  return out;
}
var _crcT = (function () { var t = [], c, i, k; for (i = 0; i < 256; i++) { c = i; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
function _crc(d) { var c = 0xFFFFFFFF; for (var i = 0; i < d.length; i++) c = _crcT[(c ^ d[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zipFiles(files) {
  var en = new TextEncoder(), parts = [], cd = [], off = 0, csz = 0;
  files.forEach(function (f) {
    var n = en.encode(f.n), d = en.encode(f.t), c = _crc(d);
    var h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint32(14, c, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, n.length, true);
    parts.push(h.buffer, n, d);
    var g = new DataView(new ArrayBuffer(46));
    g.setUint32(0, 0x02014b50, true); g.setUint16(4, 20, true); g.setUint16(6, 20, true); g.setUint16(8, 0x0800, true);
    g.setUint16(14, 0x21, true); g.setUint32(16, c, true); g.setUint32(20, d.length, true); g.setUint32(24, d.length, true);
    g.setUint16(28, n.length, true); g.setUint32(42, off, true);
    cd.push(g.buffer, n); off += 30 + n.length + d.length; csz += 46 + n.length;
  });
  var e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
  e.setUint32(12, csz, true); e.setUint32(16, off, true);
  return new Blob(parts.concat(cd, [e.buffer]), { type: "application/zip" });
}
async function sendDocument(env, chatId, name, blob, caption) {
  const fd = new FormData();
  fd.append("chat_id", String(chatId));
  fd.append("document", blob, name);
  if (caption) fd.append("caption", caption);
  const r = await fetch(TG_API + "/bot" + env.TG_TOKEN + "/sendDocument", { method: "POST", body: fd });
  return r.json().catch(() => ({}));
}
async function buildProject(env, chatId, text, mode, modelId) {
  const m = MODES[mode] || MODES[DEFAULT_MODE];
  const body = {
    model: modelId, max_tokens: 8000, detail: true, build: true, stream: false,
    system: BASE_SYS + m.persona, messages: [{ role: "user", content: text }]
  };
  const r = await engineFetch(env, "/v1/messages", body);
  if (!r.ok) throw new Error("HTTP " + r.status);
  const j = await r.json().catch(() => ({}));
  const raw = (j.content || []).filter((b) => b && b.type === "text").map((b) => b.text).join("\n");
  const files = parseFileBlocks(raw);
  if (!files.length) return false;
  const clean = stripMarkers(raw.replace(/<<<FILE:[\s\S]*?(?:<<<END>>>|$)/g, "")).trim();
  const short = (clean.split("\n").filter(Boolean).slice(0, 3).join("\n") || "المشروع جاهز.").slice(0, 900);
  for (const f of files) {
    const type = /\.html?$/i.test(f.n) ? "text/html" : /\.css$/i.test(f.n) ? "text/css" : /\.js$/i.test(f.n) ? "text/javascript" : "text/plain";
    await sendDocument(env, chatId, f.n, new Blob([f.t], { type }), null);
  }
  await sendDocument(env, chatId, "modrek-project.zip", zipFiles(files), null);
  await sendLong(env, chatId, short + "\n\nالملفات فوق جاهزة، وفيهم ZIP بكل المشروع.");
  await save(env, chatId, [{ role: "user", content: text }, { role: "assistant", content: short + " (الملفات اتبعتت كملفات + ZIP)" }].slice(-HIST_KEEP));
  return true;
}

async function readDocument(env, chatId, msg) {
  const doc = msg && msg.document;
  if (!doc || !doc.file_id) return false;
  const name = String(doc.file_name || "file");
  const mime = String(doc.mime_type || "application/octet-stream");
  const okType = /^application\/pdf$/.test(mime) || /^text\//.test(mime) || /pdf$/i.test(name) || /\.(txt|csv|md|json)$/i.test(name);
  if (!okType) { await tg(env, "sendMessage", { chat_id: chatId, text: "بقرا PDF والملفات النصية بس دلوقتي." }); return true; }
  if (Number(doc.file_size || 0) > 8e6) { await tg(env, "sendMessage", { chat_id: chatId, text: "الملف كبير أوي، أقصى حجم ٨ ميجا." }); return true; }
  const g = await tg(env, "getFile", { file_id: doc.file_id });
  const path = g && g.result && g.result.file_path;
  if (!path) return false;
  const r = await fetch(TG_API + "/file/bot" + env.TG_TOKEN + "/" + path);
  if (!r.ok) return false;
  const buf = new Uint8Array(await r.arrayBuffer());
  let bin = ""; const CH = 8192;
  for (let i = 0; i < buf.length; i += CH) bin += String.fromCharCode.apply(null, buf.subarray(i, i + CH));
  const b64 = btoa(bin);
  const ask = String(msg.caption || "").trim() || "لخص الملف ده في نقاط قصيرة، ولو فيه أرقام أو تواريخ انقلها زي ما هي.";
  const v = await engineFetch(env, "/v1/doc", { file: b64, mime: /pdf/i.test(mime) ? "application/pdf" : "text/plain", prompt: ask });
  const vj = await v.json().catch(() => ({}));
  const said = String(vj.text || (vj.error && vj.error.message) || "مقدرتش أقرا الملف.").trim();
  await sendLong(env, chatId, said);
  return true;
}
async function readPhoto(env, chatId, msg) {
  const ph = Array.isArray(msg.photo) ? msg.photo[msg.photo.length - 1] : null;
  if (!ph) return false;
  const g = await tg(env, "getFile", { file_id: ph.file_id });
  const path = g && g.result && g.result.file_path;
  if (!path) return false;
  const r = await fetch(TG_API + "/file/bot" + env.TG_TOKEN + "/" + path);
  if (!r.ok) return false;
  const buf = new Uint8Array(await r.arrayBuffer());
  if (buf.length > 4.5e6) { await tg(env, "sendMessage", { chat_id: chatId, text: "الصورة كبيرة أوي، ابعت أصغر من ٤ ميجا." }); return true; }
  let bin = ""; for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
  const b64 = btoa(bin);
  const cap = String(msg.caption || "").trim() || "وصف اللي في الصورة بالتفصيل.";
  const v = await engineFetch(env, "/v1/vision", { image: b64, mime: "image/jpeg", prompt: cap });
  const vj = await v.json().catch(() => ({}));
  const said = String(vj.text || vj.reply || (vj.error && vj.error.message) || "مقدرتش أقرا الصورة.").trim();
  await sendLong(env, chatId, said);
  return true;
}
var index_default = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/ping") {
      if (!env.TG_SECRET || url.searchParams.get("key") !== env.TG_SECRET) return new Response("forbidden", { status: 403 });
      const q = (url.searchParams.get("q") || "\u0642\u0648\u0644 \u062A\u0645\u0627\u0645 \u0628\u0633").slice(0, 200);
      const t0 = Date.now();
      try {
        const reply = await ask(env, [{ role: "user", content: q }], "pro");
        return json({ ok: true, ms: Date.now() - t0, reply: reply.slice(0, 400) });
      } catch (e) {
        return json({ ok: false, ms: Date.now() - t0, error: String(e && e.message || e) });
      }
    }
    if (request.method === "POST" && url.pathname === "/relay/ctl") {
      return relayRoute(request, env);
    }
    if (request.method === "GET" && url.pathname === "/setup") {
      return setup(request, env, url);
    }
    if (request.method === "GET") {
      return json({ ok: true, service: "modrek-telegram" });
    }
    // Browsers preflight every cross-origin POST with a JSON body. Answering it here, before the POST-only
    // guard, is what lets the Mini App's sign-in and diagnostic calls leave the page at all.
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: {
        "access-control-allow-origin": "https://modrek.pages.dev",
        "access-control-allow-headers": "content-type",
        "access-control-allow-methods": "POST, OPTIONS",
        "access-control-max-age": "86400"
      } });
    }
    if (request.method !== "POST") return new Response("method not allowed", { status: 405 });
    // engine -> bot: one short security notice the engine signed with the shared bot secret.
    // The bot holds the token and the owner's chat, so the engine never needs either.
    // Signed self-test: build a voice reply and send it to the owner's chat, then report what Telegram said.
    if (url.pathname === "/selftest/voice") {
      const raw = await request.text();
      const [ts, sig] = String(request.headers.get("x-mz-bot") || "").split(".");
      if (!env.BOT_SECRET || !ts || !sig) return new Response("forbidden", { status: 403 });
      if (Math.abs(Math.floor(Date.now() / 1e3) - Number(ts)) > 300) return new Response("stale", { status: 403 });
      if (await hmacHex(env.BOT_SECRET, ts + "." + await sha256Hex(raw)) !== sig) return new Response("forbidden", { status: 403 });
      let b = {}; try { b = JSON.parse(raw || "{}"); } catch (e) { b = {}; }
      const text = String(b.text || "أهلاً بيك يا شينودة، دي رسالة صوتية من مُدرِك.");
      if (b.mode === "mp3voice") {
        // Does Telegram take mp3 on sendVoice? Ask it and report the answer verbatim.
        const body = JSON.stringify({ text, lang: "ar" });
        const t2 = String(Math.floor(Date.now() / 1e3));
        const init = { method: "POST", headers: { "content-type": "application/json", "x-mz-bot": t2 + "." + await hmacHex(env.BOT_SECRET, t2 + "." + await sha256Hex(body)) }, body };
        const ttsUrl = String(env.ENGINE_URL || ENGINE_DEFAULT).replace(/\/$/, "") + "/v1/tts";
        // Same-zone fetch is blocked (Cloudflare 1042), so the service binding is the route that works.
        let r = null;
        if (env.ENGINE && typeof env.ENGINE.fetch === "function") { try { r = await env.ENGINE.fetch(new Request("https://engine/v1/tts", init)) } catch (e) { r = null } }
        if (!r || !r.ok) r = await fetch(ttsUrl, init);
        if (!r.ok) return json({ ok: false, stage: "tts", status: r.status, url: ttsUrl, body: (await r.text()).slice(0, 200) });
        const buf = await r.arrayBuffer();
        const fd = new FormData();
        fd.append("chat_id", OWNER_CHAT);
        fd.append("voice", new Blob([buf], { type: "audio/mpeg" }), "modrek.mp3");
        const up = await fetch(TG_API + "/bot" + env.TG_TOKEN + "/sendVoice", { method: "POST", body: fd });
        const uj = await up.json().catch(() => ({}));
        return json({ ok: !!uj.ok, status: up.status, bytes: buf.byteLength, tg: uj && (uj.voice ? { voice: uj.voice, message_id: uj.message_id } : uj) });
      }
      const ok = await sendVoiceReply(env, OWNER_CHAT, text);
      return json({ ok, chars: text.length });
    }
    if (url.pathname === "/auth/telegram") {
      // The Mini App signs itself with initData; the bot token is the key, and it never leaves this worker.
      const cors = { "access-control-allow-origin": "https://modrek.pages.dev", "access-control-allow-headers": "content-type", "access-control-allow-methods": "POST, OPTIONS" };
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
      let b = {}; try { b = JSON.parse(await request.text() || "{}"); } catch (e) { b = {}; }
      const initData = String(b.initData || "");
      console.log(JSON.stringify({ mz_tg_login: { len: initData.length, hash: /(?:^|&)hash=/.test(initData), user: /(?:^|&)user=/.test(initData) } }));
      const out = await telegramLogin(env, initData);
      if (!out || !out.token) console.log(JSON.stringify({ mz_tg_login_fail: { error: (out && out.error) || "no_token" } }));
      return new Response(JSON.stringify(out), { headers: Object.assign({ "content-type": "application/json", "cache-control": "no-store" }, cors) });
    }
    if (url.pathname === "/auth/tgdiag") {
      // What the Mini App sees on the client: how much initData arrived, and whether it is inside Telegram at all.
      const cors = { "access-control-allow-origin": "https://modrek.pages.dev", "access-control-allow-headers": "content-type", "access-control-allow-methods": "POST, OPTIONS" };
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
      let d = {}; try { d = JSON.parse(await request.text() || "{}"); } catch (e) { d = {}; }
      try {
        await env.TG.put("diag:" + Date.now() + ":" + Math.random().toString(36).slice(2, 7), JSON.stringify(d).slice(0, 900), { expirationTtl: 172800 });
      } catch (e) {}
      console.log(JSON.stringify({ mz_tg_diag: {
        stage: String(d.stage || "").slice(0, 40),
        init_len: Number(d.init_len) || 0,
        has_hash: !!d.has_hash, has_user: !!d.has_user,
        platform: String(d.platform || "").slice(0, 20), version: String(d.version || "").slice(0, 12),
        path: String(d.path || "").slice(0, 40), extra: String(d.extra || "").slice(0, 120),
        ua: String(d.ua || "").slice(0, 120)
      } }));
      return new Response(JSON.stringify({ ok: true }), { headers: Object.assign({ "content-type": "application/json" }, cors) });
    }
    if (url.pathname === "/selftest/diaglist") {
      const raw = await request.text();
      const [ts, sig] = String(request.headers.get("x-mz-bot") || "").split(".");
      if (!env.BOT_SECRET || !ts || !sig) return new Response("forbidden", { status: 403 });
      if (Math.abs(Math.floor(Date.now() / 1e3) - Number(ts)) > 300) return new Response("stale", { status: 403 });
      if (await hmacHex(env.BOT_SECRET, ts + "." + await sha256Hex(raw)) !== sig) return new Response("forbidden", { status: 403 });
      const list = await env.TG.list({ prefix: "diag:", limit: 40 });
      const rows = [];
      for (const k of (list.keys || [])) {
        const v = await env.TG.get(k.name);
        let o = null; try { o = JSON.parse(v || "null"); } catch (e) { o = null; }
        rows.push({ key: k.name, d: o });
      }
      rows.sort(function (a, b) { return a.key < b.key ? 1 : -1; });
      return json({ count: rows.length, rows: rows.slice(0, 20) });
    }
    if (url.pathname === "/selftest/tglogin") {
      // Builds initData exactly as Telegram does, then runs the same verification: proves the whole chain.
      const raw = await request.text();
      const [ts, sig] = String(request.headers.get("x-mz-bot") || "").split(".");
      if (!env.BOT_SECRET || !ts || !sig) return new Response("forbidden", { status: 403 });
      if (Math.abs(Math.floor(Date.now() / 1e3) - Number(ts)) > 300) return new Response("stale", { status: 403 });
      if (await hmacHex(env.BOT_SECRET, ts + "." + await sha256Hex(raw)) !== sig) return new Response("forbidden", { status: 403 });
      let b = {}; try { b = JSON.parse(raw || "{}"); } catch (e) { b = {}; }
      const initData = await fakeInitData(env, b.tg_id || "777000111", b.first_name || "Test");
      const out = await telegramLogin(env, initData);
      return json({ initData_len: initData.length, result: out });
    }
    if (url.pathname === "/selftest/stream") {
      const raw = await request.text();
      const [ts, sig] = String(request.headers.get("x-mz-bot") || "").split(".");
      if (!env.BOT_SECRET || !ts || !sig) return new Response("forbidden", { status: 403 });
      if (Math.abs(Math.floor(Date.now() / 1e3) - Number(ts)) > 300) return new Response("stale", { status: 403 });
      if (await hmacHex(env.BOT_SECRET, ts + "." + await sha256Hex(raw)) !== sig) return new Response("forbidden", { status: 403 });
      let b = {}; try { b = JSON.parse(raw || "{}"); } catch (e) { b = {}; }
      const q = String(b.text || "\u0627\u0634\u0631\u062d \u0641\u064a \u062b\u0644\u0627\u062b \u062c\u0645\u0644 \u0625\u0632\u0627\u064a \u0623\u0639\u0645\u0644 \u0642\u0647\u0648\u0629.");
      if (b.via === "update") {
        await handleUpdate({ message: { message_id: 900 + Math.floor(Math.random() * 90), date: Math.floor(Date.now() / 1e3), chat: { id: Number(OWNER_CHAT), type: "private" }, from: { id: Number(OWNER_CHAT), first_name: "T" }, text: q } }, env, { waitUntil: function () {} });
        return json({ ok: true, via: "update", identity: IDENT_RE.test(q) });
      }
      const st = await streamReply(env, OWNER_CHAT, [{ role: "user", content: q }], "pro", TIERS.pro.id, []);
      await tg(env, "editMessageText", { chat_id: OWNER_CHAT, message_id: st.msgId, text: toTelegramHtml(st.reply.slice(0, 3900)), parse_mode: "HTML", reply_markup: buttonsFor(st.reply) }).catch(function () {});
      return json({ ok: true, message_id: st.msgId, edits: st.edits, chars: st.reply.length, head: st.reply.slice(0, 120) });
    }
    if (url.pathname === "/selftest/kbremove") {
      const raw = await request.text();
      const [ts, sig] = String(request.headers.get("x-mz-bot") || "").split(".");
      if (!env.BOT_SECRET || !ts || !sig) return new Response("forbidden", { status: 403 });
      if (Math.abs(Math.floor(Date.now() / 1e3) - Number(ts)) > 300) return new Response("stale", { status: 403 });
      if (await hmacHex(env.BOT_SECRET, ts + "." + await sha256Hex(raw)) !== sig) return new Response("forbidden", { status: 403 });
      const r = await tg(env, "sendMessage", {
        chat_id: OWNER_CHAT,
        text: "\u062a\u0645 \u0625\u0632\u0627\u0644\u0629 \u0634\u0631\u064a\u0637 \u0627\u0644\u0623\u0632\u0631\u0627\u0631. \u0627\u0644\u062a\u0637\u0628\u064a\u0642 \u0644\u0633\u0647 \u0641\u064a \u0627\u0644\u0632\u0631 \u0627\u0644\u062c\u0627\u0646\u0628\u064a.",
        reply_markup: { remove_keyboard: true, selective: false }
      }).catch(function (e) { return { error: String(e) }; });
      var mr = (r && r.result) || {};
      return json({
        ok: !!(r && r.ok),
        message_id: mr.message_id,
        returned_reply_markup: mr.reply_markup || null,
        sent_reply_markup: { remove_keyboard: true, selective: false },
        date: mr.date,
        chat_id: mr.chat && mr.chat.id
      });
    }
    if (url.pathname === "/selftest/miniapp") {
      const raw = await request.text();
      const [ts, sig] = String(request.headers.get("x-mz-bot") || "").split(".");
      if (!env.BOT_SECRET || !ts || !sig) return new Response("forbidden", { status: 403 });
      if (Math.abs(Math.floor(Date.now() / 1e3) - Number(ts)) > 300) return new Response("stale", { status: 403 });
      if (await hmacHex(env.BOT_SECRET, ts + "." + await sha256Hex(raw)) !== sig) return new Response("forbidden", { status: 403 });
      const set = await clearMenuButton(env, OWNER_CHAT);
      const gotChat = await tg(env, "getChatMenuButton", { chat_id: OWNER_CHAT }).catch(function (e) { return { error: String(e) }; });
      const gotGlobal = await tg(env, "getChatMenuButton", {}).catch(function (e) { return { error: String(e) }; });
      return json({ set_ok: !!(set && set.ok), chat_button: gotChat && gotChat.result, global_button: gotGlobal && gotGlobal.result });
    }
    if (url.pathname === "/selftest/capcheck") {
      const raw = await request.text();
      const [ts, sig] = String(request.headers.get("x-mz-bot") || "").split(".");
      if (!env.BOT_SECRET || !ts || !sig) return new Response("forbidden", { status: 403 });
      if (Math.abs(Math.floor(Date.now() / 1e3) - Number(ts)) > 300) return new Response("stale", { status: 403 });
      if (await hmacHex(env.BOT_SECRET, ts + "." + await sha256Hex(raw)) !== sig) return new Response("forbidden", { status: 403 });
      let b = {};
      try { b = JSON.parse(raw || "{}"); } catch (e) { b = {}; }
      const n = Math.max(1, Math.min(60, Number(b.n) || 1));
      const modelId = String(b.model || TIERS.max.id);
      const tgProbe = String(b.tg || "777000111").replace(/[^0-9]/g, "").slice(0, 20) || "777000111";
      const out = [];
      for (let i = 0; i < n; i++) {
        try {
          const reply = await ask(env, [{ role: "user", content: "\u0642\u0648\u0644 \u062a\u0645\u0627\u0645 \u0628\u0633" }], "normal", modelId, [], { chatId: tgProbe });
          out.push({ i: i + 1, ok: true, len: String(reply || "").length });
        } catch (e) {
          out.push({ i: i + 1, ok: false, error: String(e && e.message || e).slice(0, 160) });
        }
      }
      return json({ model: modelId, tg: tgProbe, results: out });
    }
    if (url.pathname === "/notify/security") {
      const raw = await request.text();
      const hdr = String(request.headers.get("x-mz-bot") || "");
      const [ts, sig] = hdr.split(".");
      if (!env.BOT_SECRET || !ts || !sig) return new Response("forbidden", { status: 403 });
      if (Math.abs(Math.floor(Date.now() / 1e3) - Number(ts)) > 300) return new Response("stale", { status: 403 });
      const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(String(env.BOT_SECRET)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      const want = [...new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(ts + "." + raw)))].map((b) => b.toString(16).padStart(2, "0")).join("");
      if (want !== sig) return new Response("forbidden", { status: 403 });
      let payload = {};
      try { payload = JSON.parse(raw); } catch (e) {}
      const text = String(payload.text || "").slice(0, 600);
      if (!text) return json({ ok: false, error: "empty" });
      // Operational messages have exactly one allowed recipient: the owner's Telegram id, hard-coded here.
      // Any other chat id is refused, and the payload cannot name one.
      const OWNER_CHAT = "8337947068";
      if (payload && payload.chat_id != null && String(payload.chat_id) !== OWNER_CHAT) return new Response("forbidden: chat not allowed", { status: 403 });
      const chat = OWNER_CHAT;
      const r = await fetch(`${TG_API}/bot${env.TG_TOKEN}/sendMessage`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ chat_id: chat, text, disable_web_page_preview: true }) });
      const out = await r.json().catch(() => ({}));
      return json({ ok: !!(out && out.ok), message_id: (out && out.result && out.result.message_id) || null, error: (out && out.description) || null });
    }
    const got = request.headers.get("X-Telegram-Bot-Api-Secret-Token") || "";
    if (!env.TG_SECRET || got !== env.TG_SECRET) return new Response("forbidden", { status: 403 });
    let update;
    try {
      update = await request.json();
    } catch {
      return json({ ok: true });
    }
    if (update && update.update_id != null) {
      const now = Date.now();
      if (SEEN.has(update.update_id)) return json({ ok: true });
      SEEN.set(update.update_id, now);
      if (SEEN.size > 200) { for (const [k2, t2] of SEEN) { if (now - t2 > 600000) SEEN.delete(k2) } }
    }
    try {
      await handleUpdate(update, env, ctx);
    } catch (e) {
      const chatId = update && update.message && update.message.chat && update.message.chat.id;
      if (chatId) await tg(env, "sendMessage", { chat_id: chatId, text: "\u062D\u0635\u0644\u062A \u0645\u0634\u0643\u0644\u0629 \u0645\u0624\u0642\u062A\u0629\u060C \u062C\u0631\u0651\u0628 \u062A\u0627\u0646\u064A \u0628\u0639\u062F \u0634\u0648\u064A\u0629." }).catch(() => {
      });
    }
    return json({ ok: true });
  }
};
async function setup(request, env, url) {
  if (!env.TG_SECRET || url.searchParams.get("key") !== env.TG_SECRET) return new Response("forbidden", { status: 403 });
  if (!env.TG_TOKEN) return json({ ok: false, error: "TG_TOKEN is not set on this Worker yet" });
  const hook = new URL(request.url);
  hook.pathname = "/";
  hook.search = "";
  const r = await fetch(`${TG_API}/bot${env.TG_TOKEN}/setWebhook`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      url: hook.toString(),
      secret_token: env.TG_SECRET,
      allowed_updates: ["message", "edited_message", "callback_query"],
      drop_pending_updates: true
    })
  });
  const hookRes = await r.json().catch(() => ({}));
  const me = await tg(env, "getMe", {}).catch(() => ({}));
  let sent = null;
  const chat = String(env.ALLOWED_CHATS || "").split(",")[0].trim();
  if (url.searchParams.get("test") === "1" && chat) {
    sent = await tg(env, "sendMessage", { chat_id: chat, text: "\u0623\u0646\u0627 \u0645\u064F\u062F\u0631\u0650\u0643 \u0639\u0644\u0649 \u062A\u0644\u062C\u0631\u0627\u0645\u060C \u0648\u062C\u0627\u0647\u0632. \u0627\u0643\u062A\u0628 \u0623\u064A \u062D\u0627\u062C\u0629." }).catch((e) => ({ error: String(e) }));
  }
  return json({ webhook: hookRes, me: me && me.result ? me.result.username : me, test_message: sent });
}
__name(setup, "setup");
__name2(setup, "setup");
__name22(setup, "setup");
var TRANSFORMS = {
  "a:more": { mode: "max" },
  "a:short": { mode: "pro" },
  "a:ex": { mode: "pro" }
};
function transformAsk(data, target) {
  const t = String(target || "").slice(0, 3e3);
  if (data === "a:more") return "\u0643\u0645\u0651\u0644 \u0627\u0644\u0631\u062F \u062F\u0647 \u0645\u0646 \u062D\u064A\u062B \u0648\u0642\u0641\u060C \u0648\u0645\u062A\u0643\u0631\u0631\u0634 \u0627\u0644\u0644\u064A \u0641\u064A\u0647:\n\n" + t;
  if (data === "a:short") return "\u0627\u062E\u062A\u0635\u0631 \u0627\u0644\u0631\u062F \u062F\u0647 \u0641\u064A 5 \u0623\u0633\u0637\u0631 \u0623\u0648 5 \u062E\u0637\u0648\u0627\u062A \u0643\u062D\u062F \u0623\u0642\u0635\u0649\u060C \u0628\u0646\u0641\u0633 \u0627\u0644\u0644\u063A\u0629:\n\n" + t;
  return "\u0627\u062F\u0651\u064A \u0645\u062B\u0627\u0644 \u0639\u0645\u0644\u064A \u0648\u0627\u062D\u062F \u0642\u0635\u064A\u0631 \u0639\u0644\u0649 \u0627\u0644\u0631\u062F \u062F\u0647:\n\n" + t;
}
__name(transformAsk, "transformAsk");
__name2(transformAsk, "transformAsk");
__name22(transformAsk, "transformAsk");
var SOFT_MAX = 800;
async function condense(env, messages, reply) {
  if (String(reply).length <= SOFT_MAX) return reply;
  try {
    const more = messages.concat([
      { role: "assistant", content: reply },
      { role: "user", content: "\u0627\u062E\u062A\u0635\u0631 \u0627\u0644\u0631\u062F \u0627\u0644\u0644\u064A \u0641\u0627\u062A \u0641\u064A 5 \u0623\u0633\u0637\u0631 \u0623\u0648 5 \u062E\u0637\u0648\u0627\u062A \u0643\u062D\u062F \u0623\u0642\u0635\u0649\u060C \u0628\u0646\u0641\u0633 \u0627\u0644\u0644\u063A\u0629\u060C \u0628\u062F\u0648\u0646 \u0645\u0642\u062F\u0645\u0627\u062A \u0648\u0644\u0627 \u0639\u0646\u0627\u0648\u064A\u0646 \u0645\u0627\u0631\u0643\u062F\u0627\u0648\u0646." }
    ]).slice(-HIST_KEEP);
    const short = stripMarkers(await ask(env, more, "pro"));
    if (short && short.length >= 40 && short.length < reply.length) return short;
  } catch (e) {
  }
  return reply;
}
__name(condense, "condense");
__name2(condense, "condense");
__name22(condense, "condense");
function buttonsFor() {
  // Buttons are not a default. The one place they appear is an answer about who مُدرِك is and what it can do,
  // decided from the person's question in handleUpdate.
  return null;
}
__name(buttonsFor, "buttonsFor");
__name2(buttonsFor, "buttonsFor");
__name22(buttonsFor, "buttonsFor");
function keepTyping(env, chatId) {
  let stopped = false;
  const tick = /* @__PURE__ */ __name2(() => {
    if (!stopped) tg(env, "sendChatAction", { chat_id: chatId, action: "typing" }).catch(() => {
    });
  }, "tick");
  tick();
  const iv = setInterval(tick, 4500);
  return () => {
    stopped = true;
    clearInterval(iv);
  };
}
__name(keepTyping, "keepTyping");
__name2(keepTyping, "keepTyping");
__name22(keepTyping, "keepTyping");
async function handleCallback(cq, env, ctx) {
  const chatId = cq && cq.message && cq.message.chat && cq.message.chat.id;
  const msgId = cq && cq.message && cq.message.message_id;
  const data = String(cq && cq.data || "");
  if (!chatId) return;
  tg(env, "answerCallbackQuery", { callback_query_id: cq.id }).catch(() => {
  });
  if (!await allowed(env, chatId)) return;
  if (msgId) tg(env, "editMessageReplyMarkup", { chat_id: chatId, message_id: msgId, reply_markup: { inline_keyboard: [] } }).catch(() => {
  });
  if (data === "act:models") {
    var cur = await modelOf(env, chatId);
    var names = [];
    for (var k in TIERS) names.push((k === cur ? "\u2705 " : "\u2022 ") + TIERS[k].name + " \u2014 /model " + k);
    await tg(env, "sendMessage", { chat_id: chatId, text: "\u0627\u0644\u0645\u0648\u062f\u064a\u0644\u0627\u062a:\n" + names.join("\n") + "\n\n\u0627\u062e\u062a\u0631 \u0628\u0627\u0644\u0623\u0645\u0631 \u0645\u062b\u0644 /model max" });
    return;
  }
  if (data === "act:img") {
    await kvPut(env, "img:" + chatId, "1");
    await tg(env, "sendMessage", { chat_id: chatId, text: "\u0627\u0643\u062a\u0628 \u0648\u0635\u0641 \u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0644\u064a \u0639\u0627\u064a\u0632\u0647\u0627\u060c \u0648\u0623\u0646\u0627 \u0623\u0639\u0645\u0644\u0647\u0627\u0644\u0643." });
    return;
  }
  if (data.indexOf("lap:") === 0) {
    var bits = data.split(":");
    var tok = bits.slice(2).join(":") || "";
    var yes = bits[1] === "y";
    var ap = await botCall(env, "/bot/laptop/approve", { chat_id: String(chatId), id: tok, yes: yes });
    if (!ap || ap.ok === false) {
      var why = ap && ap.error;
      await tg(env, "sendMessage", { chat_id: chatId, text: why === "expired" ? "الأمر ده انتهت صلاحيته، ابعته تاني." : (why === "no_pending" ? "مفيش أمر مستني تأكيد." : "مش قادر أنفذ ده دلوقتي.") });
      return;
    }
    if (ap.canceled) { await tg(env, "sendMessage", { chat_id: chatId, text: "تمام، مش هشغله." }); return; }
    var jr = ap.job || {};
    var stopC = keepTyping(env, chatId);
    try {
      if (jr.state === "rejected" || jr.state === "no-device") {
        var why2 = jr.reason === "no_device" ? "مفيش جهاز مسجل على الرابط، فمفيش حاجة تتنفذ."
          : jr.reason === "interactive_unsupported" ? "الأمر ده بيفتح نافذة على الشاشة، والبرنامج اللي على اللاب توب محتاج تحديث عشان أقدر أفتحها قدامك.\nمش هفتحها في مكان مش هتشوفه، فاستنى التحديث وابعته تاني."
          : "مش قادر أبعت الأمر للاب توب دلوقتي.";
        await tg(env, "sendMessage", { chat_id: chatId, text: why2 });
        return;
      }
      var txt = "شغّلته على اللاب توب. هبعتلك النتيجة أول ما تخلص.";
      for (var ci = 0; ci < 5; ci++) {
        await new Promise(function (r) { setTimeout(r, 2000); });
        var pr = await botCall(env, "/bot/laptop/poll", { chat_id: String(chatId) });
        var js = (pr && pr.jobs) || [];
        var mine = null;
        for (var q = 0; q < js.length; q++) if (js[q].id === jr.id) mine = js[q];
        if (mine && !mine.pending) { txt = laptopResultText(mine); break; }
      }
      await tg(env, "sendMessage", { chat_id: chatId, text: txt });
    } finally { stopC(); }
    return;
  }
  if (data === "a:reset") {
    MEM_STATE.delete("h:" + chatId);
    await kvDel(env, "h:" + chatId);
    await tg(env, "sendMessage", { chat_id: chatId, text: "\u0627\u0628\u062A\u062F\u064A\u0646\u0627 \u0645\u0646 \u0627\u0644\u0623\u0648\u0644. \u0627\u0643\u062A\u0628 \u0633\u0624\u0627\u0644\u0643." });
    return;
  }
  const tr = TRANSFORMS[data];
  console.log("callback data=" + data + " chat=" + chatId + " handled=" + !!tr);
  if (!tr) return;
  const stopTyping = keepTyping(env, chatId);
  try {
    const hist = await history(env, chatId);
    const target = cq && cq.message && cq.message.text || "";
    const messages = hist.concat([{ role: "user", content: transformAsk(data, target) }]).slice(-HIST_KEEP);
    const reply = await ask(env, messages, tr.mode, null, null, { chatId: chatId });
    const clean = stripMarkers(reply);
    await save(env, chatId, messages.concat([{ role: "assistant", content: clean }]));
    await sendLong(env, chatId, clean, buttonsFor(clean));
  } catch (e) {
    await tg(env, "sendMessage", { chat_id: chatId, text: "\u062D\u0635\u0644\u062A \u0645\u0634\u0643\u0644\u0629 \u0645\u0624\u0642\u062A\u0629\u060C \u062C\u0631\u0651\u0628 \u062A\u0627\u0646\u064A \u0628\u0639\u062F \u0634\u0648\u064A\u0629." }).catch(() => {
    });
  } finally {
    stopTyping();
  }
}
__name(handleCallback, "handleCallback");
__name2(handleCallback, "handleCallback");
__name22(handleCallback, "handleCallback");
const OWNER_CHAT = "8337947068";

// The Mini App is the same site the browser opens, with Telegram's theme on top.
var MINI_APP = "https://modrek.pages.dev/tg/";
var MINI_LABEL = "\u0627\u0641\u062a\u062d \u0645\u064f\u062f\u0631\u0650\u0643";

// One menu button, the Mini App, and nothing else persistent: no reply keyboard, no extra bars.
async function setMenuApp(env, chatId) {
  var mb = { type: "web_app", text: "\u0645\u064f\u062f\u0631\u0650\u0643", web_app: { url: MINI_APP } };
  var r = await tg(env, "setChatMenuButton", { menu_button: mb }).catch(function (e) { return { error: String(e) }; });
  if (chatId) await tg(env, "setChatMenuButton", { chat_id: chatId, menu_button: mb }).catch(function () {});
  return r;
}
async function clearMenuButton(env, chatId) {
  var r = await tg(env, "setChatMenuButton", { menu_button: { type: "default" } }).catch(function (e) { return { error: String(e) }; });
  if (chatId) await tg(env, "setChatMenuButton", { chat_id: chatId, menu_button: { type: "default" } }).catch(function () {});
  return r;
}

// The persistent button sits above the keyboard and never scrolls away, on Android and iOS alike.
function miniKeyboard() {
  return {
    keyboard: [[{ text: MINI_LABEL, web_app: { url: MINI_APP } }]],
    resize_keyboard: true,
    is_persistent: true,
    input_field_placeholder: "\u0627\u0643\u062a\u0628 \u0633\u0624\u0627\u0644\u0643 \u0623\u0648 \u0627\u0641\u062a\u062d \u0645\u064f\u062f\u0631\u0650\u0643"
  };
}

var IDENT_RE = /(\u0627\u0646\u062a \u0645\u064a\u0646|\u0625\u0646\u062a \u0645\u064a\u0646|\u0645\u064a\u0646 \u0627\u0646\u062a|\u0645\u064a\u0646 \u0625\u0646\u062a|\u0628\u062a\u0639\u0645\u0644 \u0627\u064a\u0647|\u0628\u062a\u0639\u0645\u0644 \u0625\u064a\u0647|\u062a\u0642\u062f\u0631 \u062a\u0639\u0645\u0644 \u0627\u064a\u0647|\u062a\u0642\u062f\u0631 \u062a\u0639\u0645\u0644 \u0625\u064a\u0647|\u0645\u0648\u062f\u0631\u0643 \u062f\u0647 \u0627\u064a\u0647|\u0645\u064f\u062f\u0631\u0650\u0643 \u062f\u0647 \u0627\u064a\u0647|\u0627\u064a\u0647 \u0645\u0648\u062f\u0631\u0643|\u0625\u064a\u0647 \u0645\u064f\u062f\u0631\u0650\u0643|\u0628\u062a\u0639\u0645\u0644 \u0627\u064a\u0647 \u064a\u0627|\u0627\u0646\u062a \u0627\u064a\u0647|who are you|what can you do)/i;
var SITE_URL = "https://modrek.pages.dev";
var SITE_APP = "https://modrek.pages.dev/tg/";
// Telegram takes about one edit a second per chat; faster than this and the API starts refusing edits.
var STREAM_EDIT_MS = 1200;

// Streaming answer: the reply is edited into the message while it is still being generated.
async function askStream(env, messages, mode, modelId, mem, onText, chatId) {
  var m = MODES[mode] || MODES[DEFAULT_MODE];
  var body = {
    model: modelId || "modrek-ai",
    max_tokens: m.tok,
    detail: m.detail,
    stream: true,
    system: BASE_SYS + m.persona,
    messages: messages
  };
  if (m.quality) body.quality = m.quality;
  mem = Array.isArray(mem) ? mem : [];
  if (mem.length) body.system += "\n[\u0630\u0627\u0643\u0631\u0629 \u0627\u0644\u0645\u0633\u062a\u062e\u062f\u0645]\n" + mem.slice(0, 30).map(function (f) { return "- " + f }).join("\n");
  var r = await engineFetch(env, "/v1/messages", body, chatId);
  if (!r.ok) {
    var raw = await r.text().catch(function () { return ""; });
    throw new Error("HTTP " + r.status + " " + String(raw).slice(0, 120));
  }
  var reader = r.body.getReader();
  var dec = new TextDecoder();
  var buf = "", out = "";
  for (;;) {
    var step = await reader.read();
    if (step.done) break;
    buf += dec.decode(step.value, { stream: true });
    var lines = buf.split("\n");
    buf = lines.pop();
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (line.indexOf("data:") !== 0) continue;
      var d = line.slice(5).trim();
      if (!d || d === "[DONE]") continue;
      var j = null;
      try { j = JSON.parse(d); } catch (e) { continue; }
      var t = "";
      if (j.type === "content_block_delta" && j.delta) t = j.delta.text || "";
      else if (j.choices && j.choices[0] && j.choices[0].delta) t = j.choices[0].delta.content || "";
      else if (typeof j.response === "string") t = j.response;
      if (!t) continue;
      out += t;
      if (onText) onText(out);
    }
  }
  return out.trim();
}

// One message that keeps being edited: the answer types itself out instead of arriving after a pause.
// One short line after an answer, plain text, never a button row: a next step he can take in one word.

async function streamReply(env, chatId, messages, mode, modelId, mem) {
  var started = await tg(env, "sendMessage", { chat_id: chatId, text: "\u270d\ufe0f" }).catch(function () { return null; });
  var msgId = started && started.result && started.result.message_id;
  var latest = "", sent = "", edits = 0;
  var flush = async function () {
    var t = latest;
    if (!t || t === sent || !msgId) return;
    sent = t;
    edits++;
    await tg(env, "editMessageText", {
      chat_id: chatId, message_id: msgId,
      text: t.length > 3900 ? t.slice(0, 3900) : t,
      disable_web_page_preview: true
    }).catch(function () {});
  };
  var timer = setInterval(function () { flush(); }, STREAM_EDIT_MS);
  var reply = "";
  try {
    reply = await askStream(env, messages, mode, modelId, mem, function (partial) { latest = partial; }, chatId);
  } finally {
    clearInterval(timer);
  }
  await flush();
  return { reply: reply, msgId: msgId, edits: edits };
}

// The small row of actions under every answer. Each one has a real handler.
function actionRows() {
  return [
    [{ text: "\ud83d\uddbc\ufe0f \u062c\u0631\u0628 \u0635\u0648\u0631\u0629", callback_data: "act:img" }, { text: "\ud83e\udde0 \u0627\u0644\u0645\u0648\u062f\u064a\u0644\u0627\u062a", callback_data: "act:models" }],
    [{ text: "\u2b50 \u0627\u0634\u062a\u0631\u0643", url: SITE_APP }, { text: "\ud83c\udf10 \u0627\u0644\u0645\u0648\u0642\u0639", url: SITE_URL }]
  ];
}

// HMAC-SHA256 returning bytes, so one hash can key the next (Telegram's initData needs exactly that).
async function hmacBytes(keyBytes, msg) {
  var k = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(msg)));
}
function hexOf(bytes) {
  return [...bytes].map(function (b) { return b.toString(16).padStart(2, "0") }).join("");
}

// Telegram signs initData with a key derived from the bot token: HMAC_SHA256("WebAppData", token).
async function initDataCheck(env, initData, botToken) {
  var p = new URLSearchParams(initData);
  var hash = String(p.get("hash") || "");
  if (!hash) return { ok: false, error: "no_hash" };
  p.delete("hash");
  var pairs = [...p.entries()].sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; })
    .map(function (kv) { return kv[0] + "=" + kv[1] }).join("\n");
  var secret = await hmacBytes(new TextEncoder().encode("WebAppData"), String(botToken || ""));
  var want = hexOf(await hmacBytes(secret, pairs));
  if (want !== hash) return { ok: false, error: "bad_signature" };
  var authDate = Number(p.get("auth_date") || 0);
  if (!authDate || Math.abs(Date.now() / 1e3 - authDate) > 3 * 3600) return { ok: false, error: "stale" };
  var user = {};
  try { user = JSON.parse(p.get("user") || "{}") } catch (e) { user = {} }
  if (!user || !user.id) return { ok: false, error: "no_user" };
  return { ok: true, user: user };
}

// Verified Telegram identity -> the normal Modrek session, created or reused on the engine.
async function telegramLogin(env, initData) {
  if (!initData || String(initData).length > 4096) return { ok: false, error: "no_initdata" };
  var v = await initDataCheck(env, initData, env.TG_TOKEN);
  if (!v.ok) return { ok: false, error: v.error };
  try {
    var r = await engineSigned(env, "/bot/telegram-login", {
      tg_id: String(v.user.id),
      first_name: String(v.user.first_name || ""),
      username: String(v.user.username || "")
    });
    var j = await r.json().catch(function () { return {}; });
    if (!r.ok || !j.token) return { ok: false, error: (j.error && j.error.message) || ("engine " + r.status) };
    return { ok: true, token: j.token, user: j.user, tier: j.tier, created: j.created };
  } catch (e) {
    return { ok: false, error: String(e && e.message || e).slice(0, 120) };
  }
}

// Builds initData the way Telegram does, for the self-test only.
async function fakeInitData(env, tgId, firstName) {
  var user = JSON.stringify({ id: Number(tgId), first_name: firstName, username: "test", language_code: "ar" });
  var p = new URLSearchParams();
  p.set("auth_date", String(Math.floor(Date.now() / 1e3)));
  p.set("query_id", "AA" + Math.floor(Math.random() * 1e9));
  p.set("user", user);
  var pairs = [...p.entries()].sort(function (a, b) { return a[0] < b[0] ? -1 : 1; }).map(function (kv) { return kv[0] + "=" + kv[1] }).join("\n");
  var secret = await hmacBytes(new TextEncoder().encode("WebAppData"), String(env.TG_TOKEN || ""));
  var hash = hexOf(await hmacBytes(secret, pairs));
  p.set("hash", hash);
  return p.toString();
}

// Signed call to the engine, for the features that are gated for everyone else.
async function engineSigned(env, path, payload) {
  var body = JSON.stringify(payload || {});
  var ts = String(Math.floor(Date.now() / 1e3));
  var sig = ts + "." + await hmacHex(env.BOT_SECRET, ts + "." + await sha256Hex(body));
  var init = { method: "POST", headers: { "content-type": "application/json", "x-mz-bot": sig }, body: body };
  if (env.ENGINE && typeof env.ENGINE.fetch === "function") return env.ENGINE.fetch("https://modrek-ai" + path, init);
  return fetch((env.ENGINE_URL || ENGINE_DEFAULT) + path, init);
}


// ══ laptop, memory and watches ══
// The relay key never leaves this worker: the engine asks for a relay call through /relay/ctl,
// this route proves the caller with the same HMAC the engine already uses, and only three relay
// paths are reachable from here. Enrollment, revoke and device admin are not among them.
var RELAY_ALLOWED = ["/v1/ctl/enqueue", "/v1/ctl/job", "/v1/ctl/status"];
function jsonS(o, s) { return new Response(JSON.stringify(o), { status: s || 200, headers: { "content-type": "application/json" } }); }

async function relayCtl(env, path, method, body) {
  var url = "https://laptop-relay.shenoudaemadofficialpage.workers.dev" + path;
  var init = {
    method: method || "GET",
    headers: { "Authorization": "Bearer " + String(env.RELAY_KEY || ""), "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined
  };
  // Same-zone worker to worker fetch is refused at the edge; the binding is the way through.
  var r = (env.RELAY && typeof env.RELAY.fetch === "function") ? await env.RELAY.fetch(url, init) : await fetch(url, init);
  var t = await r.text();
  return { status: r.status, text: t };
}

async function relayRoute(request, env) {
  if (!env.RELAY_KEY) return jsonS({ ok: false, error: "relay_not_configured" }, 503);
  var raw = await request.text();
  var hdr = String(request.headers.get("x-mz-bot") || "");
  var parts = hdr.split(".");
  if (parts.length !== 2) return jsonS({ ok: false, error: "unauthorized" }, 403);
  var ts = parts[0];
  if (Math.abs(Math.floor(Date.now() / 1000) - Number(ts)) > 300) return jsonS({ ok: false, error: "stale" }, 403);
  var want = await hmacHex(String(env.BOT_SECRET || ""), ts + "." + raw);
  if (want !== parts[1]) return jsonS({ ok: false, error: "unauthorized" }, 403);
  var b = {};
  try { b = JSON.parse(raw || "{}"); } catch (e) { b = {}; }
  var path = String(b.path || "");
  if (RELAY_ALLOWED.indexOf(path.split("?")[0]) < 0) return jsonS({ ok: false, error: "path_not_allowed" }, 403);
  var r = await relayCtl(env, path, b.method === "POST" ? "POST" : "GET", b.body || null);
  return new Response(r.text, { status: r.status, headers: { "content-type": "application/json; charset=utf-8" } });
}

var LAP_WORD_RE = /(اللاب توب|اللابتوب|لابتوب|لابتوبي|الجهاز|الكمبيوتر|\blaptop\b|\bpc\b|ويندوز|windows)/i;
var LAP_STATUS_RE = /(شغال|متصل|فاتح|مفتوح|موجود|أونلاين|اونلاين|online|connected|واصل)/i;
var LAP_OPEN_RE = /^\s*(افتح|شغّل|شغل|نفّذ|نفذ|open|run|start)\s+(.+)$/i;
var LAP_READ_RE = /^\s*(?:اقرا|اقرأ|اعرض|وريني|هات|read|show|cat|type)\s+(?:لي\s+)?(?:الملف|ملف|file|المجلد|فولدر|folder)?\s*(.+)$/i;
var LAP_LS_RE = /^\s*(?:ايه|إيه|what)\s+(?:في|ف|inside)\s+(.+)$/i;
var LAP_LIST_RE = /^\s*(?:الملفات|المجلدات|list|ls|dir)\s+(?:في|ف|in)?\s*(.*)$/i;
var READ_VERB_RE = /^(Get-[A-Za-z]|Test-Path|Select-[A-Za-z]|Measure-[A-Za-z]|Resolve-Path|Where-Object|hostname\b|whoami\b|ipconfig\b|systeminfo\b|tasklist\b)/i;

function psq(p) { return "'" + String(p || "").replace(/'/g, "''") + "'"; }

// What he asked for, as one PowerShell line plus a read/write verdict. Anything not provably a read
// is a write: the confirmation card is the thing that makes that safe, not this classifier.
function laptopIntent(text) {
  var t = String(text || "").trim();
  if (!t) return null;
  if (t.charAt(0) === "!") {
    var raw = t.slice(1).trim();
    return raw ? { kind: READ_VERB_RE.test(raw) ? "read" : "write", cmd: raw } : null;
  }
  if (!LAP_WORD_RE.test(t)) {
    if (READ_VERB_RE.test(t)) return { kind: "read", cmd: t };
    var lead = /^\s*(افتح|شغّل|شغل|نفّذ|نفذ|open|run)\s+(.{2,})$/i.exec(t);
    if (lead) {
      var tgt = lead[2].trim().replace(/^["'«»]+|["'«»]+$/g, "");
      if (/^[A-Za-z]:\\/.test(tgt) || /\.(exe|msc|cpl|lnk|bat|cmd|ps1|txt|pdf|docx?|xlsx?|png|jpe?g|mp4)$/i.test(tgt) || /^(notepad|calc|mspaint|explorer|cmd|powershell|chrome|msedge|code|winword|excel)$/i.test(tgt)) {
        return { kind: "write", cmd: "Start-Process -FilePath " + psq(tgt) };
      }
    }
    return null;
  }
  if (LAP_STATUS_RE.test(t) && t.length < 60) return { kind: "status" };
  var m = LAP_READ_RE.exec(t);
  if (m && m[1]) {
    var p = m[1].trim().replace(/^["'«»]+|["'«»]+$/g, "");
    return { kind: "read", cmd: "Get-Content -LiteralPath " + psq(p) + " -TotalCount 80" };
  }
  m = LAP_LS_RE.exec(t);
  if (m && m[1]) return { kind: "read", cmd: "Get-ChildItem -LiteralPath " + psq(m[1].trim().replace(/^["'«»]+|["'«»]+$/g, "")) + " | Select-Object Name,Length,LastWriteTime | Format-Table -AutoSize | Out-String -Width 120" };
  m = LAP_LIST_RE.exec(t);
  if (m) {
    var d = String(m[1] || "").trim().replace(/^["'«»]+|["'«»]+$/g, "");
    return { kind: "read", cmd: d ? "Get-ChildItem -LiteralPath " + psq(d) + " | Select-Object Name,Length,LastWriteTime | Format-Table -AutoSize | Out-String -Width 120" : "Get-ChildItem | Select-Object Name,Length,LastWriteTime | Format-Table -AutoSize | Out-String -Width 120" };
  }
  m = LAP_OPEN_RE.exec(t);
  if (m && m[2]) {
    var target = m[2].trim().replace(/^["'«»]+|["'«»]+$/g, "");
    if (LAP_WORD_RE.test(target) && target.length < 30) return { kind: "unclear", cmd: "" };
    return { kind: "write", cmd: "Start-Process -FilePath " + psq(target) };
  }
  if (/^\s*(افتح|شغّل|شغل|نفّذ|نفذ)\s*$/i.test(t)) return { kind: "unclear", cmd: "" };
  return null;
}

function fmtAge(sec) {
  var n = Number(sec);
  if (!isFinite(n) || n < 0) return "مش معروف";
  if (n < 90) return n + " ثانية";
  if (n < 5400) return Math.round(n / 60) + " دقيقة";
  return Math.round(n / 3600) + " ساعة";
}

async function laptopStatusLine(env, chatId) {
  var j = await botCall(env, "/bot/laptop/status", { chat_id: String(chatId) });
  if (!j || j.ok === false) {
    if (j && j.error === "not_owner") return "الأمر ده لصاحب الجهاز بس.";
    return "مش قادر أوصل للرابط اللي بيوصلني باللاب توب دلوقتي.";
  }
  if (!j.online) {
    return "اللاب توب مش متصل دلوقتي" + (j.age_sec !== null && j.age_sec !== undefined ? " — آخر ظهور قبل " + fmtAge(j.age_sec) : "") + ".\nلو بعتلي أمر قراءة هيتنفذ أول ما يفتح، وأي أمر بيغيّر حاجة لازم يتنفذ وهو مفتوح.";
  }
  return "اللاب توب متصل ✅" + (j.device ? " (" + j.device + ")" : "") + (j.age_sec !== null && j.age_sec !== undefined ? " — آخر ظهور قبل " + fmtAge(j.age_sec) : "") + ".";
}

function laptopResultText(j) {
  var cmd = String(j.cmd || "").trim();
  if (j.state === "expired") {
    return j.kind === "write"
      ? "⏳ اللاب توب كان مقفول، والأمر ده ما اتنفذش:\n" + cmd + "\n\nلو لسه عايزه قولهولي وهو مفتوح."
      : "⏳ اللاب توب ما كانش متصل خلال ١٢ ساعة، فالأمر ما اتنفذش:\n" + cmd;
  }
  var out = String(j.output || "").trim();
  var head = "✅ اتنفذ على اللاب توب" + (j.ms ? " (" + Math.round(j.ms / 100) / 10 + "ث)" : "");
  if (j.refused || j.exit === 90) {
    return "🛑 الأمر ما اتنفذش، والكونكتور رفضه:\n" + cmd + "\n\n" + out.slice(0, 1200);
  }
  if (typeof j.exit === "number" && j.exit !== 0) head = "⚠️ اتنفذ وخرج بكود " + j.exit;
  var body = out.length > 3200 ? out.slice(0, 3200) + "\n… (اتقص)" : out;
  return head + "\n\n" + body;
}

async function runLaptopRead(env, chatId, cmd) {
  var j = await botCall(env, "/bot/laptop/run", { chat_id: String(chatId), cmd: cmd, kind: "read" });
  if (!j || j.ok === false || j.state === "rejected" || j.state === "no-device") {
    var why = j && (j.reason || j.error);
    if (why === "no_device") return "مفيش جهاز مسجل على الرابط، فمفيش حاجة تتنفذ.";
    if (why === "queue_full") return "الطابور مليان أوامر دلوقتي، جرّب بعد دقيقة.";
    return "مش قادر أبعت الأمر للاب توب دلوقتي.";
  }
  // Reads usually come back in a couple of seconds; the cron carries the slow ones.
  for (var i = 0; i < 6; i++) {
    await new Promise(function (r) { setTimeout(r, 2000); });
    var p = await botCall(env, "/bot/laptop/poll", { chat_id: String(chatId) });
    var jobs = (p && p.jobs) || [];
    var mine = null;
    for (var k = 0; k < jobs.length; k++) if (jobs[k].id === j.id) mine = jobs[k];
    if (mine && !mine.pending) return laptopResultText(mine);
  }
  return "شغّلت الأمر على اللاب توب، والنتيجة هتوصلك هنا أول ما تخلص.";
}

async function askLaptopConfirm(env, chatId, cmd, kind) {
  var c = await botCall(env, "/bot/laptop/confirm", { chat_id: String(chatId), cmd: cmd, kind: kind || "write" });
  if (!c || c.ok === false || !c.id) {
    await tg(env, "sendMessage", { chat_id: chatId, text: "مش قادر أجهز الأمر ده دلوقتي." });
    return;
  }
  await tg(env, "sendMessage", {
    chat_id: chatId,
    text: "هشغّل ده على اللاب توب:\n\n" + cmd + "\n\nده بيغيّر حاجة على الجهاز، فأكّد الأول.",
    reply_markup: { inline_keyboard: [[{ text: "شغّله ✅", callback_data: "lap:y:" + c.id }, { text: "بلاش", callback_data: "lap:n:" + c.id }]] }
  });
}

async function handleLaptopIntent(env, chatId, text) {
  var it = laptopIntent(text);
  if (!it) return false;
  if (!isAdmin(env, chatId)) {
    await tg(env, "sendMessage", { chat_id: chatId, text: "التحكم في اللاب توب لصاحب الجهاز بس." });
    return true;
  }
  if (it.kind === "unclear") {
    await tg(env, "sendMessage", { chat_id: chatId, text: "فهمت إنك بتتكلم عن اللاب توب، بس مش متأكد إيه اللي أشغله بالظبط.\nاكتب الأمر كده: /lap run <الأمر>\nأو ابعت الأمر بعد علامة تعجب: !<الأمر>\nوللقراءة: اقرا الملف C:\\path\\file.txt" });
    return true;
  }
  if (it.kind === "status") {
    await tg(env, "sendMessage", { chat_id: chatId, text: await laptopStatusLine(env, chatId) });
    return true;
  }
  if (it.kind === "write") {
    await askLaptopConfirm(env, chatId, it.cmd, "write");
    return true;
  }
  var stop = keepTyping(env, chatId);
  try {
    await tg(env, "sendMessage", { chat_id: chatId, text: await runLaptopRead(env, chatId, it.cmd) });
  } finally { stop(); }
  return true;
}

// ── watches ──
var WATCH_RE = /(راقب|راقبه|تابع|بلّغني|بلغني|قولّي لما|قولي لما|عايز أعرف لما|عايز اعرف لما|watch|notify me)/i;
var PRICE_RE = /(سعر|السعر|price|بكام|تمن)/i;
var URL_RE = /https?:\/\/[^\s<>"']+/i;
var PATH_RE = /([A-Za-z]:\\[^\s<>"']+)/;

function watchEvery(text) {  var m = /كل\s+(\d+)\s*(دقيقة|دقيقه|ساعة|ساعه|ساعات)/i.exec(text) || /every\s+(\d+)\s*(min|minute|hour)/i.exec(text);
  if (!m) return 0;
  var n = Number(m[1]);
  if (/ساعة|ساعه|ساعات|hour/i.test(m[2])) n = n * 60;
  return n;
}

function everyText(min) {
  var n = Number(min) || 0;
  if (n === 60) return "كل ساعة";
  if (n > 60 && n % 60 === 0) return "كل " + (n / 60) + " ساعة";
  return "كل " + n + " دقيقة";
}

// ── mail rules: a sender, a word, a subject, or anything new ──
var MAIL_RE = /(ايميل|إيميل|ايميلات|إيميلات|جيميل|gmail|\bmail\b|انبوكس|inbox)/i;

function mailRule(text) {
  var m = /(?:^|\s)(?:من|from)\s+([^\s<>"،]+@[^\s<>"،]+\.[A-Za-z]{2,})/i.exec(text);
  if (m) { var addr = m[1].replace(/[.,)]+$/, ""); return { rule: "from:" + addr, label: "إيميل من " + addr }; }
  m = /(?:^|\s)(?:الموضوع|subject)\s+(.+)$/i.exec(text);
  if (m) { var s = m[1].trim().replace(/["']/g, "").slice(0, 60); return { rule: "subject:" + s, label: "إيميل موضوعه \"" + s + "\"" }; }
  m = /(?:^|\s)(?:فيه|فيها|بيقول|كلمة|contains|about)\s+(.+)$/i.exec(text);
  if (m) { var w = m[1].trim().replace(/["'.]/g, "").slice(0, 60); if (w) return { rule: "contains:" + w, label: "إيميل فيه \"" + w + "\"" }; }
  return { rule: "any", label: "إيميل جديد" };
}

async function handleWatchIntent(env, chatId, text) {
  if (!WATCH_RE.test(text)) return false;
  if (!isAdmin(env, chatId)) {
    await tg(env, "sendMessage", { chat_id: chatId, text: "المراقبة لصاحب الحساب بس." });
    return true;
  }
  var url = (URL_RE.exec(text) || [])[0] || "";
  var path = (PATH_RE.exec(text) || [])[0] || "";
  var iv = watchEvery(text);
  var kind = "", target = "", rule = "", label = "";
  if (!url && MAIL_RE.test(text)) {
    var mr = mailRule(text);
    var jm = await botCall(env, "/bot/watch/add", { chat_id: String(chatId), kind: "mail", target: mr.label, rule: mr.rule, label: mr.label, interval_min: iv || 0 });
    if (!jm || jm.ok === false) {
      await tg(env, "sendMessage", { chat_id: chatId, text: "مش قادر أضيف المراقبة دي دلوقتي." });
      return true;
    }
    await tg(env, "sendMessage", { chat_id: chatId, text: "تمام، هتابع إيميلك وأقولك أول ما يوصل " + mr.label.replace(/^إيميل /, "") + ".\nبفحص كل ساعة، ومش هفحص أسرع من كده.\nومش بعلّم ولا بمسح ولا بحرّك أي إيميل عندك، بس أشوف اللي يطابق." });
    return true;
  }
  if (url) {
    target = url.replace(/[.,)]+$/, "");
    if (PRICE_RE.test(text)) { kind = "price"; rule = "any"; label = "سعر " + target; }
    else { kind = "page"; rule = "hash"; label = "صفحة " + target; }
  } else if (path) {
    kind = "file"; target = path; rule = "hash"; label = "ملف " + path;
  } else {
    await tg(env, "sendMessage", { chat_id: chatId, text: "ابعتلي اللينك أو مسار الملف اللي عايزني أراقبه، وأنا أتابعه وأقولك أول ما يتغير.\nمثال: راقب https://modrek.pages.dev كل ساعة" });
    return true;
  }
  var j = await botCall(env, "/bot/watch/add", { chat_id: String(chatId), kind: kind, target: target, rule: rule, label: label, interval_min: iv || 0 });
  if (!j || j.ok === false) {
    await tg(env, "sendMessage", { chat_id: chatId, text: "مش قادر أضيف المراقبة دي دلوقتي." });
    return true;
  }
  await tg(env, "sendMessage", { chat_id: chatId, text: "تمام، هتابع " + (kind === "price" ? "السعر" : kind === "file" ? "الملف" : "الصفحة") + " وأقولك أول ما يتغير.\nكل " + j.watch.interval_min + " دقيقة، والأقل من كده مش هينفع عشان محملش على الموقع." });
  return true;
}

// ── one memory, from the chat ──
var REMEMBER_RE = /^\s*(?:افتكر|اتذكر|خزّن|خزن|remember)\s+(?:إن|ان|that)?\s*(.+)$/i;
var FORGET_RE = /^\s*(?:انسى|امسح|forget)\s+(.+)$/i;

async function handleMemoryIntent(env, chatId, text) {
  var m = REMEMBER_RE.exec(text);
  if (m && m[1] && m[1].trim().length > 2) {
    var j = await botCall(env, "/bot/memory/save", { chat_id: String(chatId), text: m[1].trim().slice(0, 240), kind: "note" });
    await tg(env, "sendMessage", { chat_id: chatId, text: (j && j.added) ? "تمام، حفظتها. هفتكرها في الموقع وهنا." : "دي متسجلة عندي بالفعل." });
    return true;
  }
  m = FORGET_RE.exec(text);
  if (m && m[1] && m[1].trim().length > 2) {
    var f = await botCall(env, "/bot/memory/forget", { chat_id: String(chatId), q: m[1].trim() });
    await tg(env, "sendMessage", { chat_id: chatId, text: (f && f.removed) ? "مسحتها." : "مفيش حاجة مطابقة عندي أمسحها." });
    return true;
  }
  return false;
}

async function intentRouter(env, chatId, text) {
  try {
    if (await handleMemoryIntent(env, chatId, text)) return true;
    if (await handleWatchIntent(env, chatId, text)) return true;
    if (await handleLaptopIntent(env, chatId, text)) return true;
  } catch (e) {
    await tg(env, "sendMessage", { chat_id: chatId, text: "حصلت مشكلة وأنا بنفذ ده، جرّب تاني." }).catch(function () {});
    return true;
  }
  return false;
}

async function watchListText(env, chatId) {
  var j = await botCall(env, "/bot/watch/list", { chat_id: String(chatId) });
  var list = (j && j.watches) || [];
  if (!list.length) return "مفيش حاجة بتتابعها دلوقتي.\nقول: راقب https://example.com كل ساعة";
  var lines = ["اللي بتتابعه:"];
  for (var i = 0; i < list.length; i++) {
    var w = list[i];
    lines.push((i + 1) + ". " + (w.label || w.target) + " — " + everyText(w.interval_min) + (w.last_note ? "\n   آخر حالة: " + w.last_note : ""));
  }
  lines.push("\n/off رقم — توقف مراقبة\n/check رقم — افحص دلوقتي");
  return lines.join("\n");
}

async function handleUpdate(update, env, ctx) {
  if (update && update.callback_query) {
    await handleCallback(update.callback_query, env, ctx);
    return;
  }
  const msg = update.message || update.edited_message;
  if (!msg || !msg.chat) return;
  const chatId = msg.chat.id;
  let text = typeof msg.text === "string" ? msg.text.trim() : "";
  const wasVoice = !text && !!(msg.voice || msg.audio);
  const note = msg.voice || msg.audio || null;
  if (!text && note && note.file_id) {
    const tr = await transcribe(env, note.file_id, note.duration);
    text = String(tr.text || "").trim();
    if (!text) {
      // Say what actually went wrong: a silent note, a provider outage and a quota are three different things.
      const line = tr.reason === "quota"
        ? "التحويل الصوتي واقف دلوقتي (حد الاستخدام). اكتب اللي عايزه وأنا أرد."
        : (tr.reason === "download" || tr.reason === "engine" || tr.reason === "providers_failed")
          ? "مش قادر أفتح التسجيل دلوقتي — ابعته تاني أو اكتب اللي عايزه."
          : "مش سامع كلام في التسجيل — ابعته تاني أو اكتب اللي عايزه.";
      await tg(env, "sendMessage", { chat_id: chatId, text: line });
      return;
    }
  }
  if (ctx && msg.message_id) ctx.waitUntil(react(env, chatId, msg.message_id, text));
  if (text.startsWith("/")) {
    await command(env, chatId, text);
    return;
  }
  if (!await allowed(env, chatId)) {
    await tg(env, "sendMessage", { chat_id: chatId, text: REFUSAL });
    return;
  }
  if (text && await intentRouter(env, chatId, text)) return;
  // "جرب صورة" leaves a flag: the next message is the picture description, not a chat question.
  if (text && await kvGet(env, "img:" + chatId)) {
    await kvDel(env, "img:" + chatId);
    const stopI = keepTyping(env, chatId);
    try {
      const r = await engineSigned(env, "/v1/images", { prompt: text.slice(0, 900) });
      const j = await r.json().catch(function () { return {}; });
      if (!r.ok || !j.image) {
        await tg(env, "sendMessage", { chat_id: chatId, text: "\u0645\u0634 \u0642\u0627\u062f\u0631 \u0623\u0639\u0645\u0644 \u0627\u0644\u0635\u0648\u0631\u0629 \u062f\u0644\u0648\u0642\u062a\u064a\u060c \u062c\u0631\u0651\u0628 \u062a\u0627\u0646\u064a \u0628\u0639\u062f \u0634\u0648\u064a\u0629." });
      } else {
        const bin = Uint8Array.from(atob(j.image), function (c) { return c.charCodeAt(0); });
        const fd = new FormData();
        fd.append("chat_id", String(chatId));
        fd.append("caption", text.slice(0, 200));
        fd.append("photo", new Blob([bin], { type: "image/jpeg" }), "modrek.jpg");
        const up = await fetch(TG_API + "/bot" + env.TG_TOKEN + "/sendPhoto", { method: "POST", body: fd });
        const uj = await up.json().catch(function () { return {}; });
        if (!uj || !uj.ok) await tg(env, "sendMessage", { chat_id: chatId, text: "\u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u062a\u0639\u0645\u0644\u062a \u0628\u0633 \u062a\u0644\u062c\u0631\u0627\u0645 \u0631\u0641\u0636 \u064a\u0633\u062a\u0644\u0645\u0647\u0627\u060c \u062c\u0631\u0651\u0628 \u062a\u0627\u0646\u064a." });
      }
    } catch (e) {
      await tg(env, "sendMessage", { chat_id: chatId, text: "\u062d\u0635\u0644\u062a \u0645\u0634\u0643\u0644\u0629 \u0648\u0627\u0646\u0627 \u0628\u0639\u0645\u0644 \u0627\u0644\u0635\u0648\u0631\u0629\u060c \u062c\u0631\u0651\u0628 \u062a\u0627\u0646\u064a." });
    } finally { stopI(); }
    return;
  }
  if (msg.photo) {
    const stopP = keepTyping(env, chatId);
    try { const okp = await readPhoto(env, chatId, msg); if (okp) return; } catch (e) {} finally { stopP(); }
  }
  if (msg.document) {
    const stopD = keepTyping(env, chatId);
    try { const okd = await readDocument(env, chatId, msg); if (okd) return; } catch (e) {} finally { stopD(); }
  }
  if (!text) {
    if (msg.document) await tg(env, "sendMessage", { chat_id: chatId, text: "مقدرتش أفتح الملف ده، جرّب PDF أو ملف نصي." });
    return;
  }
  const stopTyping = keepTyping(env, chatId);
  const wantsButtons = IDENT_RE.test(text);
  console.log(JSON.stringify({ mz_kb: { identity: wantsButtons } }));
  const kb = wantsButtons ? { inline_keyboard: actionRows() } : null;
  try {
    const mode = await modeOf(env, chatId);
    const tier = await modelOf(env, chatId);
    if (BUILD_RE.test(text) && THING_RE.test(text)) {
      try {
        const done = await buildProject(env, chatId, text, mode, TIERS[tier].id);
        if (done) return;
      } catch (e) {}
    }
    const hist = await history(env, chatId);
    const messages = [...hist, { role: "user", content: text }].slice(-HIST_KEEP);
    const mem = await memFacts(env, chatId, text);
    if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(botCall(env, "/bot/memory/extract", { chat_id: String(chatId), text }).catch(() => {}));
    const pref = await voicePref(env, chatId);
    const wantsVoice = pref === "1" ? true : pref === "0" ? false : !!wasVoice;
    let clean = "";
    let streamedId = null;
    if (wantsVoice) {
      const reply = await ask(env, messages, mode, TIERS[tier].id, mem, { chatId: chatId });
      clean = await condense(env, messages, stripMarkers(reply));
    } else {
      // Text answer: it types itself into one message instead of arriving after a long pause.
      const st = await streamReply(env, chatId, messages, mode, TIERS[tier].id, mem);
      clean = await condense(env, messages, stripMarkers(st.reply));
      streamedId = st.msgId;
      if (streamedId) {
        await tg(env, "editMessageText", {
          chat_id: chatId, message_id: streamedId,
          text: toTelegramHtml(clean.slice(0, 3900)), parse_mode: "HTML",
          disable_web_page_preview: true, reply_markup: kb
        }).catch(function () {});
      }
    }
    await save(env, chatId, [...messages, { role: "assistant", content: clean }]);
    if (streamedId) {
      if (clean.length > 3900) await sendLong(env, chatId, clean.slice(3900));
      return;
    }
    // Built-in default with no stored mode at all: auto — a voice note in gets a voice note back, plain text
    // gets text. /voice on|off|auto is only an optional override; nothing has to be set for the default to work.
    const withVoice = wantsVoice;
    const needsText = clean.length > 280 || /```|\d/.test(clean) || /https?:\/\//.test(clean);
    if (withVoice && !needsText) {
      const said = await sendVoiceReply(env, chatId, clean);
      if (!said) await sendLong(env, chatId, clean, kb);
    } else {
      await sendLong(env, chatId, clean, kb);
      if (withVoice) await sendVoiceReply(env, chatId, clean);
    }
  } finally {
    stopTyping();
  }
}
__name(handleUpdate, "handleUpdate");
__name2(handleUpdate, "handleUpdate");
__name22(handleUpdate, "handleUpdate");
var REACT = {
  greeting: "\u{1F601}",
  // 😁
  thanks: "\u{1F64F}",
  // 🙏
  question: "\u{1F914}",
  // 🤔
  code: "\u26A1",
  // ⚡
  celebrate: "\u{1F389}",
  // 🎉
  long: "\u{1F4AF}",
  // 💯
  plain: "\u{1F44D}"
  // 👍
};
function pickReaction(text) {
  const t = String(text || "").trim();
  if (!t) return REACT.plain;
  const low = t.toLowerCase();
  if (/^(السلام|سلام|صباح|مساء|هاي|هلا|hi|hello|hey|good (morning|evening))/.test(low)) return REACT.greeting;
  if (/(شكرا|شكرًا|متشكر|تسلم|thanks|thank you|thx)/.test(low)) return REACT.thanks;
  if (/(كود|code|برمج|function|دالة|bug|debug|script|api)/.test(low)) return REACT.code;
  if (/(مبروك|عاش|تمام كده|جامد|تحفة|great|awesome|perfect|nice)/.test(low)) return REACT.celebrate;
  if (/[?؟]/.test(t) || /^(هل|ايه|إيه|ليه|كيف|ازاي|إزاي|امتى|فين|مين|why|what|how|when|where|who|can you|could you|is it|are you)/.test(low)) return REACT.question;
  if (t.length > 280) return REACT.long;
  return REACT.plain;
}
__name(pickReaction, "pickReaction");
__name2(pickReaction, "pickReaction");
__name22(pickReaction, "pickReaction");
async function react(env, chatId, messageId, text) {
  if (!env.TG_TOKEN) return;
  const emoji = pickReaction(text);
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 4e3);
  try {
    const r = await fetch(`${TG_API}/bot${env.TG_TOKEN}/setMessageReaction`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, message_id: messageId, reaction: [{ type: "emoji", emoji }] }),
      signal: ac.signal
    });
    try {
      console.log("react " + emoji + " status=" + r.status + " " + (await r.text()).slice(0, 120));
    } catch {
    }
  } catch (e) {
  } finally {
    clearTimeout(timer);
  }
}
__name(react, "react");
__name2(react, "react");
__name22(react, "react");

async function enginePost(env, path, body, headers) {
  const init = { method: "POST", headers: headers || { "content-type": "application/json" }, body: body };
  if (env.ENGINE && typeof env.ENGINE.fetch === "function") return env.ENGINE.fetch("https://modrek-ai" + path, init);
  const base = String(env.ENGINE_URL || ENGINE_DEFAULT).replace(/\/$/, "");
  return fetch(base + path, init);
}
async function botCall(env, path, payload) {
  const body = JSON.stringify(payload || {});
  const ts = String(Math.floor(Date.now() / 1e3));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(String(env.BOT_SECRET || "")), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = [...new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(ts + "." + body)))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const r = await enginePost(env, path, body, { "content-type": "application/json", "x-mz-bot": ts + "." + sig });
  return r.json().catch(() => ({}));
}

async function voicePref(env, chatId) {
  var m = memGet("v:" + chatId);
  if (m != null) return String(m);
  try { var v = await kvGet(env, "v:" + chatId); return v == null ? null : String(v); } catch (e) { return null }
}
async function voiceOn(env, chatId) {
  return (await voicePref(env, chatId)) === "1";
}
async function voiceOnOld(env, chatId) {
  var mvv = memGet("v:" + chatId);
  if (mvv != null) return mvv === "1";
  try { return (await kvGet(env, "v:" + chatId)) === "1"; } catch (e) { return false; }
}
async function sendVoiceReply(env, chatId, text) {
  try {
    let clean = String(text || "").replace(/<[^>]+>/g, " ").replace(/https?:\/\/\S+/g, " ").replace(/[*_`#>|]+/g, " ").replace(/\s+/g, " ").trim();
    // The name is مُدرِك on screen. If the voice still says it wrong, TTS_NAME_SAY (a worker var) overrides
    // just the spoken spelling; empty means the written form is what gets read.
    if (env.TTS_NAME_SAY) clean = clean.replace(/مُدرِك|مودرك|مدرك/g, String(env.TTS_NAME_SAY));
    if (!clean) return false;
    // Spoken answers stay under roughly twenty seconds: this voice runs near fifteen characters a second.
    if (clean.length > 300) {
      const cut = clean.slice(0, 300);
      const stop = Math.max(cut.lastIndexOf("."), cut.lastIndexOf("؟"), cut.lastIndexOf("!"), cut.lastIndexOf("،"));
      clean = (stop > 120 ? cut.slice(0, stop + 1) : cut.slice(0, Math.max(0, cut.lastIndexOf(" ")))).trim() + "…";
    }
    const body = JSON.stringify({ text: clean, lang: "ar" });
    const init = { method: "POST", headers: { "content-type": "application/json" }, body };
    // Same proof the transcription call uses: no user session here, so the call is signed.
    const ts = String(Math.floor(Date.now() / 1000));
    init.headers["x-mz-bot"] = ts + "." + await hmacHex(env.BOT_SECRET, ts + "." + await sha256Hex(body));
    const base = String(env.ENGINE_URL || ENGINE_DEFAULT).replace(/\/$/, "");
    let r = null;
    if (env.ENGINE && typeof env.ENGINE.fetch === "function") {
      try { r = await env.ENGINE.fetch(new Request("https://engine/v1/tts", init)) } catch (e) { r = null }
    }
    if (!r || !r.ok) r = await fetch(base + "/v1/tts", init);
    if (!r || !r.ok) { sttLog({ stage: "tts", ok: false, status: r ? r.status : null }); return false; }
    const buf = await r.arrayBuffer();
    const type = r.headers.get("content-type") || "";
    if (buf.byteLength < 800) { sttLog({ stage: "tts", ok: false, bytes: buf.byteLength, type }); return false; }
    const fd = new FormData();
    fd.append("chat_id", String(chatId));
    fd.append("voice", new Blob([buf], { type: type || "audio/mpeg" }), /ogg/i.test(type) ? "modrek.ogg" : "modrek.mp3");
    const up = await fetch(TG_API + "/bot" + env.TG_TOKEN + "/sendVoice", { method: "POST", body: fd });
    const uj = await up.json().catch(() => ({}));
    sttLog({ stage: "voice_sent", ok: !!(uj && uj.ok), bytes: buf.byteLength, chars: clean.length, status: up.status, error: uj && uj.ok ? null : String((uj && uj.description) || "").slice(0, 120) });
    return !!(uj && uj.ok);
  } catch (e) { return false; }
}
async function memFacts(env, chatId, q) {
  try {
    const j = await botCall(env, "/bot/memory", { chat_id: String(chatId), q: String(q || "").slice(0, 200) });
    const list = Array.isArray(j.facts) ? j.facts : [];
    return list.map(function (f) { return typeof f === "string" ? f : (f && f.fact) || ""; }).filter(Boolean);
  } catch (e) { return []; }
}
async function ask(env, messages, mode, modelId, mem, opts) {
  const m = MODES[mode] || MODES[DEFAULT_MODE];
  const body = {
    model: modelId || "modrek-ai",
    max_tokens: m.tok,
    detail: m.detail,
    stream: false,
    ...m.quality ? { quality: m.quality } : {},
    system: BASE_SYS + m.persona,
    messages
  };
  mem = Array.isArray(mem) ? mem : [];
  if (opts && opts.deep) body.deep = true;
  if (mem.length) body.system += "\n[ذاكرة المستخدم — معلومات تعرفها عنه من محادثات سابقة على الموقع أو هنا. استخدمها طبيعي، متقولهاش حرفياً، ومتقلش إن عندك ذاكرة إلا لو سأل.]\n" + mem.slice(0, 30).map(function (f) { return "- " + f }).join("\n");
  const r = await engineFetch(env, "/v1/messages", body, opts && opts.chatId);
  try {
    console.log("ask mode=" + mode + " model=" + (r.headers.get("X-Modrek-Model") || "?") + " status=" + r.status);
  } catch {
  }
  if (!r.ok) {
    const raw = await r.text().catch(() => "");
    let said = "";
    try {
      said = (JSON.parse(raw).error || {}).message || "";
    } catch {
    }
    throw new Error(said || "HTTP " + r.status);
  }
  const j = await r.json();
  const text = (j.content || []).filter((b) => b && b.type === "text").map((b) => b.text).join("\n").trim();
  return text || "(\u0631\u062F \u0641\u0627\u0636\u064A)";
}
__name(ask, "ask");
__name2(ask, "ask");
__name22(ask, "ask");
async function engineFetch(env, path, body, tgId) {
  // A Telegram chat has no session token: the bot signs the call and names the Telegram user inside
  // the signed body, so the engine can meter that person instead of the bot as a whole.
  if (tgId) body.tg_user = String(tgId);
  const raw = JSON.stringify(body);
  const init = { method: "POST", headers: { "content-type": "application/json" }, body: raw };
  if (tgId && env.BOT_SECRET) {
    const ts = String(Math.floor(Date.now() / 1000));
    init.headers["x-mz-bot"] = ts + "." + await hmacHex(env.BOT_SECRET, ts + "." + await sha256Hex(raw));
  }
  if (env.ENGINE && typeof env.ENGINE.fetch === "function") {
    return env.ENGINE.fetch("https://modrek-ai" + path, init);
  }
  return fetch((env.ENGINE_URL || ENGINE_DEFAULT) + path, init);
}
__name(engineFetch, "engineFetch");
__name2(engineFetch, "engineFetch");
__name22(engineFetch, "engineFetch");
async function sha256Hex(str) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function hmacHex(secret, msg) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(String(secret || "")), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function sttLog(o) {
  try { console.log(JSON.stringify({ mz_stt: o })); } catch (e) {}
}
async function transcribe(env, fileId, duration) {
  const g = await tg(env, "getFile", { file_id: fileId });
  const path = g && g.result && g.result.file_path;
  if (!path) { sttLog({ stage: "getFile", ok: false, error: String((g && g.description) || "no_file_path").slice(0, 120) }); return { text: "", reason: "download" }; }
  const r = await fetch(`${TG_API}/file/bot${env.TG_TOKEN}/${path}`);
  if (!r.ok) { sttLog({ stage: "download", ok: false, status: r.status }); return { text: "", reason: "download" }; }
  const bytes = await r.arrayBuffer();
  const audio = toBase64(bytes);
  if (audio.length < 200) { sttLog({ stage: "download", ok: false, error: "too_small", bytes: bytes.byteLength }); return { text: "", reason: "download" }; }
  const body = JSON.stringify({ audio, lang: "ar", duration: Number(duration) || 0, short: Number(duration) > 0 && Number(duration) <= 3 });
  const init = { method: "POST", headers: { "content-type": "application/json" }, body };
  // No user session on this side: the engine accepts a bot-signed call for transcription.
  const ts = String(Math.floor(Date.now() / 1000));
  init.headers["x-mz-bot"] = ts + "." + await hmacHex(env.BOT_SECRET, ts + "." + await sha256Hex(body));
  let t;
  try {
    t = env.ENGINE && typeof env.ENGINE.fetch === "function"
      ? await env.ENGINE.fetch("https://modrek-ai/v1/transcribe", init)
      : await fetch((env.ENGINE_URL || ENGINE_DEFAULT) + "/v1/transcribe", init);
  } catch (e) {
    sttLog({ stage: "engine", ok: false, error: String((e && e.message) || e).slice(0, 120) });
    return { text: "", reason: "engine" };
  }
  const raw = await t.text();
  let j = {};
  try { j = JSON.parse(raw); } catch (e) {}
  const text = String(j.text || "").trim();
  sttLog({ stage: "engine", ok: t.ok, status: t.status, bytes: bytes.byteLength, secs: Number(duration) || 0, chars: text.length, provider: j.provider || null, reason: j.reason || null, error: t.ok ? null : String((j && j.error && (j.error.message || j.error.type)) || raw.slice(0, 120)) });
  if (!t.ok) return { text: "", reason: (t.status === 402 || t.status === 429) ? "quota" : "engine" };
  if (!text) return { text: "", reason: String(j.reason || "silent") };
  return { text, reason: "" };
}
__name(transcribe, "transcribe");
__name2(transcribe, "transcribe");
__name22(transcribe, "transcribe");
var REFUSAL = "\u0627\u0644\u0628\u0648\u062A \u062F\u0647 \u0628\u0627\u0644\u062F\u0639\u0648\u0629. \u0644\u0648 \u0645\u0639\u0627\u0643 \u0643\u0648\u062F \u062F\u0639\u0648\u0629\u060C \u0627\u0641\u062A\u062D \u0627\u0644\u0644\u064A\u0646\u0643 \u0627\u0644\u0644\u064A \u0648\u0635\u0644\u0643 \u0623\u0648 \u0627\u0628\u0639\u062A /start \u0648\u0627\u0644\u0643\u0648\u062F \u0645\u0639\u0627\u0647.";
var BOT_LINK = "https://t.me/Modrek1bot";
function isAdmin(env, chatId) {
  const admin = String(env.ADMIN_CHAT || "8337947068");
  return admin.split(",").map((s) => s.trim()).includes(String(chatId));
}
__name(isAdmin, "isAdmin");
__name2(isAdmin, "isAdmin");
__name22(isAdmin, "isAdmin");
function inviteCode() {
  const abc = "abcdefghijkmnopqrstuvwxyz23456789";
  const b = crypto.getRandomValues(new Uint8Array(10));
  let out = "";
  for (const x of b) out += abc[x % abc.length];
  return out;
}
__name(inviteCode, "inviteCode");
__name2(inviteCode, "inviteCode");
__name22(inviteCode, "inviteCode");
async function mintInvite(env, chatId) {
  const code = inviteCode();
  await kvPut(env, "inv:" + code, JSON.stringify({ by: String(chatId), at: Date.now(), used_by: null, used_at: null }));
  return code;
}
__name(mintInvite, "mintInvite");
__name2(mintInvite, "mintInvite");
__name22(mintInvite, "mintInvite");
async function inviteStats(env) {
  const list = await env.TG.list({ prefix: "inv:" });
  let unused = 0, used = 0;
  for (const k of list.keys) {
    const v = await env.TG.get(k.name, "json");
    if (v && v.used_by) used++;
    else unused++;
  }
  return { unused, used, total: unused + used };
}
__name(inviteStats, "inviteStats");
__name2(inviteStats, "inviteStats");
__name22(inviteStats, "inviteStats");
async function redeemInvite(env, chatId, code) {
  const key = "inv:" + code;
  const v = await env.TG.get(key, "json");
  if (!v) return "unknown";
  if (v.used_by) return "used";
  v.used_by = String(chatId);
  v.used_at = Date.now();
  await kvPut(env, key, JSON.stringify(v));
  await kvPut(env, "allow:" + chatId, JSON.stringify({ at: Date.now(), code }));
  return "ok";
}
__name(redeemInvite, "redeemInvite");
__name2(redeemInvite, "redeemInvite");
__name22(redeemInvite, "redeemInvite");
async function command(env, chatId, text) {
  const [cmd, arg] = text.split(/\s+/);
  const c = cmd.slice(1).split("@")[0].toLowerCase();
  if (c === "research" || c === "بحث") {
    if (!await allowed(env, chatId)) { await tg(env, "sendMessage", { chat_id: chatId, text: REFUSAL }); return; }
    const q = String(text.slice(cmd.length).trim());
    if (q.length < 3) { await tg(env, "sendMessage", { chat_id: chatId, text: "اكتب السؤال بعد الأمر، مثال: /research أفضل مصادر لتعلم البرمجة" }); return; }
    const stopR = keepTyping(env, chatId);
    try {
      const tier = await modelOf(env, chatId);
      const mem = await memFacts(env, chatId, q);
      const reply = await ask(env, [{ role: "user", content: q }], "deep", TIERS[tier].id, mem, { deep: true, chatId: chatId });
      await sendLong(env, chatId, stripMarkers(reply));
    } catch (e) {
      await tg(env, "sendMessage", { chat_id: chatId, text: "مش قادر أبحث دلوقتي، جرّب تاني بعد شوية." });
    } finally { stopR(); }
    return;
  }
  if (c === "app" || c === "\u062a\u0637\u0628\u064a\u0642") {
    await tg(env, "sendMessage", {
      chat_id: chatId,
      text: "\u0627\u0644\u062a\u0637\u0628\u064a\u0642: https://modrek.pages.dev/app"
    });
    return;
  }
  if (c === "voice") {
    if (!await allowed(env, chatId)) { await tg(env, "sendMessage", { chat_id: chatId, text: REFUSAL }); return; }
    const v = String(arg || "").toLowerCase();
    const on = v === "on" || v === "1" || v === "تشغيل";
    const off = v === "off" || v === "0" || v === "ايقاف" || v === "إيقاف";
    const auto = v === "auto" || v === "تلقائي";
    if (!on && !off && !auto) {
      const cur = await voicePref(env, chatId);
      const label = cur === "1" ? "دايماً صوت" : cur === "0" ? "نص بس" : "تلقائي (لو بعتت فويس ترد فويس)";
      await tg(env, "sendMessage", { chat_id: chatId, text: "الرد الصوتي: " + label + "\n/voice on — صوت دايماً\n/voice off — نص بس\n/voice auto — تلقائي" });
      return;
    }
    if (auto) {
      memSet("v:" + chatId, ""); await kvDel(env, "v:" + chatId);
      await tg(env, "sendMessage", { chat_id: chatId, text: "تمام، تلقائي: لو بعتت فويس هرد فويس، ولو كتبت هرد نص." });
      return;
    }
    memSet("v:" + chatId, on ? "1" : "0");
    await kvPut(env, "v:" + chatId, on ? "1" : "0");
    await tg(env, "sendMessage", { chat_id: chatId, text: on ? "تمام، هبعتلك الرد صوت كمان." : "تمام، نص بس." });
    return;
  }
  if (c === "model") {
    if (!await allowed(env, chatId)) { await tg(env, "sendMessage", { chat_id: chatId, text: REFUSAL }); return; }
    const v = String(arg || "").toLowerCase();
    const cur = await modelOf(env, chatId);
    if (!v) {
      await tg(env, "sendMessage", { chat_id: chatId, text: "الموديل الحالي: " + TIERS[cur].name + "\n\n/model pro — Modrek Pro (متوازن)\n/model max — Modrek Max (الأقوى)\n/model lite — Modrek Lite (الأسرع)\n/model code — Modrek Code (برمجة)" });
      return;
    }
    if (!TIERS[v]) { await tg(env, "sendMessage", { chat_id: chatId, text: "اختار واحد من: pro / max / lite / code" }); return; }
    await setModel(env, chatId, v);
    await tg(env, "sendMessage", { chat_id: chatId, text: "تمام، بقى " + TIERS[v].name + "." });
    return;
  }
  if (c === "start") {
    const code = String(arg || "").trim().replace(/^start=?/, "");
    if (code) {
      const r = await redeemInvite(env, chatId, code);
      if (r === "ok") {
        await tg(env, "sendMessage", { chat_id: chatId, text: "\u0623\u0647\u0644\u0627\u064B \u0628\u064A\u0643 \u0641\u064A \u0645\u064F\u062F\u0631\u0650\u0643. \u0627\u0644\u062F\u0639\u0648\u0629 \u0627\u062A\u0641\u0639\u0644\u062A\u060C \u0648\u0627\u0646\u062A \u0628\u0642\u064A\u062A \u062A\u0642\u062F\u0631 \u062A\u0633\u062A\u062E\u062F\u0645 \u0627\u0644\u0628\u0648\u062A. \u0627\u0643\u062A\u0628 \u0623\u064A \u062D\u0627\u062C\u0629." });
        return;
      }
      if (r === "used") {
        await tg(env, "sendMessage", { chat_id: chatId, text: "\u0627\u0644\u062F\u0639\u0648\u0629 \u062F\u064A \u0627\u062A\u0633\u062A\u0639\u0645\u0644\u062A \u0642\u0628\u0644 \u0643\u062F\u0647. \u0644\u0648 \u0645\u062D\u062A\u0627\u062C \u062F\u0639\u0648\u0629 \u062C\u062F\u064A\u062F\u0629 \u0643\u0644\u0645 \u0635\u0627\u062D\u0628 \u0627\u0644\u0628\u0648\u062A." });
        return;
      }
      await tg(env, "sendMessage", { chat_id: chatId, text: "\u0627\u0644\u0643\u0648\u062F \u0645\u0634 \u0645\u0648\u062C\u0648\u062F \u0623\u0648 \u063A\u0644\u0637. \u0631\u0627\u062C\u0639 \u0627\u0644\u0644\u064A\u0646\u0643 \u0627\u0644\u0644\u064A \u0648\u0635\u0644\u0643." });
      return;
    }
    if (!await allowed(env, chatId)) {
      await tg(env, "sendMessage", { chat_id: chatId, text: REFUSAL });
      return;
    }
    await clearMenuButton(env, chatId);
    // No reply keyboard: the menu button beside the message field is the way into the Mini App.
    await tg(env, "sendMessage", { chat_id: chatId, text: welcome(await modeOf(env, chatId)) });
    return;
  }
  if (c === "help") {
    if (!await allowed(env, chatId)) {
      await tg(env, "sendMessage", { chat_id: chatId, text: REFUSAL });
      return;
    }
    await tg(env, "sendMessage", { chat_id: chatId, text: welcome(await modeOf(env, chatId)) });
    return;
  }
  if (c === "invite") {
    if (!isAdmin(env, chatId)) {
      await tg(env, "sendMessage", { chat_id: chatId, text: "\u0627\u0644\u0623\u0645\u0631 \u062F\u0647 \u0644\u0635\u0627\u062D\u0628 \u0627\u0644\u0628\u0648\u062A \u0628\u0633." });
      return;
    }
    const n = Math.min(Math.max(Number(arg) || 1, 1), 20);
    const codes = [];
    for (let i = 0; i < n; i++) codes.push(await mintInvite(env, chatId));
    const s = await inviteStats(env);
    const body = codes.map((code) => BOT_LINK + "?start=" + code).join("\n");
    await tg(env, "sendMessage", { chat_id: chatId, text: (n === 1 ? "\u062F\u0639\u0648\u0629 \u062C\u062F\u064A\u062F\u0629:\n" : n + " \u062F\u0639\u0648\u0627\u062A \u062C\u062F\u064A\u062F\u0629:\n") + body + "\n\n\u0641\u0627\u0636\u0644 " + s.unused + " \u062F\u0639\u0648\u0629 \u0645\u0634 \u0645\u0633\u062A\u0639\u0645\u0644\u0629\u060C \u0648" + s.used + " \u0627\u062A\u0633\u062A\u0639\u0645\u0644\u062A." });
    return;
  }
  if (c === "invites") {
    if (!isAdmin(env, chatId)) {
      await tg(env, "sendMessage", { chat_id: chatId, text: "\u0627\u0644\u0623\u0645\u0631 \u062F\u0647 \u0644\u0635\u0627\u062D\u0628 \u0627\u0644\u0628\u0648\u062A \u0628\u0633." });
      return;
    }
    const s = await inviteStats(env);
    await tg(env, "sendMessage", { chat_id: chatId, text: "\u0627\u0644\u062F\u0639\u0648\u0627\u062A: " + s.unused + " \u0645\u0634 \u0645\u0633\u062A\u0639\u0645\u0644\u0629\u060C \u0648" + s.used + " \u0627\u062A\u0633\u062A\u0639\u0645\u0644\u062A. \u0627\u0644\u0625\u062C\u0645\u0627\u0644\u064A " + s.total + "." });
    return;
  }
  if (!await allowed(env, chatId)) {
    await tg(env, "sendMessage", { chat_id: chatId, text: REFUSAL });
    return;
  }
  if (c === "laptop" || c === "lap" || c === "لاب") {
    var larg = String(text.slice(cmd.length).trim());
    if (!isAdmin(env, chatId)) { await tg(env, "sendMessage", { chat_id: chatId, text: "التحكم في اللاب توب لصاحب الجهاز بس." }); return; }
    if (!larg || /^(status|حالة|حاله)$/i.test(larg)) { await tg(env, "sendMessage", { chat_id: chatId, text: await laptopStatusLine(env, chatId) }); return; }
    if (/^(recent|سجل)$/i.test(larg)) {
      var rj = await botCall(env, "/bot/laptop/recent", { chat_id: String(chatId), limit: 6 });
      var rows = (rj && rj.jobs) || [];
      if (!rows.length) { await tg(env, "sendMessage", { chat_id: chatId, text: "مفيش أوامر اتنفذت قبل كده." }); return; }
      await tg(env, "sendMessage", { chat_id: chatId, text: rows.map(function (r) { return "• " + String(r.cmd || "").slice(0, 70) + " — " + r.state; }).join("\n") });
      return;
    }
    var lcmd = larg.replace(/^(run|نفذ|شغل)\s+/i, "");
    if (READ_VERB_RE.test(lcmd) || /^(Get-|Test-Path)/i.test(lcmd)) {
      var stopL = keepTyping(env, chatId);
      try { await tg(env, "sendMessage", { chat_id: chatId, text: await runLaptopRead(env, chatId, lcmd) }); } finally { stopL(); }
      return;
    }
    await askLaptopConfirm(env, chatId, lcmd, "write");
    return;
  }
  if (c === "watches" || c === "مراقبة" || c === "مراقبه") {
    await tg(env, "sendMessage", { chat_id: chatId, text: await watchListText(env, chatId) });
    return;
  }
  if (c === "off" || c === "ايقاف" || c === "إيقاف") {
    var rm = await botCall(env, "/bot/watch/remove", { chat_id: String(chatId), which: String(arg || "") });
    await tg(env, "sendMessage", { chat_id: chatId, text: (rm && rm.removed) ? "وقفت المراقبة." : "مفيش مراقبة بالرقم ده." });
    return;
  }
  if (c === "check" || c === "افحص") {
    await tg(env, "sendMessage", { chat_id: chatId, text: "بفحص دلوقتي…" });
    var cr = await botCall(env, "/bot/watch/check", { chat_id: String(chatId), which: String(arg || "") });
    var res = (cr && cr.results) || [];
    if (!res.length) { await tg(env, "sendMessage", { chat_id: chatId, text: "مفيش حاجة بتتابعها." }); return; }
    await tg(env, "sendMessage", { chat_id: chatId, text: res.map(function (r) { return "• " + (r.label || r.id) + ": " + (r.error ? "تعذر الفحص" : (r.note || "")); }).join("\n") });
    return;
  }
  if (c === "memory" || c === "ذاكرة" || c === "ذاكره") {
    var mq = String(text.slice(cmd.length).trim());
    var mj = await botCall(env, "/bot/memory", { chat_id: String(chatId), q: mq });
    var mf = (mj && mj.facts) || [];
    if (!mf.length) { await tg(env, "sendMessage", { chat_id: chatId, text: mq ? "مفيش حاجة عندي عن " + mq + "." : "لسه مش عارف عنك حاجات. قول: افتكر إن ..." }); return; }
    await tg(env, "sendMessage", { chat_id: chatId, text: mf.slice(0, 25).map(function (f) { return "• " + f.fact; }).join("\n") + ((mj && mj.linked) ? "" : "\n\n(لسه مش مربوط بحسابك على الموقع — اربطه عشان الذاكرة تبقى واحدة في الاتنين)") });
    return;
  }
  if (c === "remember" || c === "افتكر") {
    var rt = String(text.slice(cmd.length).trim());
    if (rt.length < 3) { await tg(env, "sendMessage", { chat_id: chatId, text: "اكتب اللي عايزني أفتكره بعد الأمر." }); return; }
    var rj2 = await botCall(env, "/bot/memory/save", { chat_id: String(chatId), text: rt.slice(0, 240), kind: "note" });
    await tg(env, "sendMessage", { chat_id: chatId, text: (rj2 && rj2.added) ? "تمام، حفظتها." : "دي متسجلة عندي بالفعل." });
    return;
  }
  if (c === "new" || c === "reset") {
    MEM_STATE.delete("h:" + chatId);
    await kvDel(env, "h:" + chatId);
    await tg(env, "sendMessage", { chat_id: chatId, text: "\u0627\u0628\u062A\u062F\u064A\u0646\u0627 \u0645\u062D\u0627\u062F\u062B\u0629 \u062C\u062F\u064A\u062F\u0629." });
    return;
  }
  if (c === "mode") {
    const want = MODE_ALIAS[String(arg || "").toLowerCase()] || "";
    if (want) {
      memSet("mode:" + chatId, want);
      await kvPut(env, "mode:" + chatId, want);
      await tg(env, "sendMessage", { chat_id: chatId, text: "\u0637\u0648\u0644 \u0627\u0644\u0631\u062F \u0628\u0642\u0649: " + want });
    } else {
      await tg(env, "sendMessage", { chat_id: chatId, text: "\u0637\u0648\u0644 \u0627\u0644\u0631\u062F \u0627\u0644\u062D\u0627\u0644\u064A: " + await modeOf(env, chatId) + "\n\u0627\u062E\u062A\u0627\u0631: /mode short \u0623\u0648 /mode normal \u0623\u0648 /mode deep" });
    }
    return;
  }
  if (c === "id") {
    await tg(env, "sendMessage", { chat_id: chatId, text: "chat id: " + chatId });
    return;
  }
}
__name(command, "command");
__name2(command, "command");
__name22(command, "command");
async function allowed(env, chatId) {
  const list = String(env.ALLOWED_CHATS || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (list.includes(String(chatId))) return true;
  if (isAdmin(env, chatId)) return true;
  if (memGet("allow:" + chatId) || await kvGet(env, "allow:" + chatId)) return true;
  if (!list.length) {
    const owner = await env.TG.get("owner");
    if (!owner) {
      await kvPut(env, "owner", String(chatId));
      return true;
    }
    if (owner === String(chatId)) return true;
  }
  return false;
}
__name(allowed, "allowed");
__name2(allowed, "allowed");
__name22(allowed, "allowed");
async function modeOf(env, chatId) {
  const m = memGet("mode:" + chatId) || await kvGet(env, "mode:" + chatId);
  return MODE_LIST.includes(m) ? m : DEFAULT_MODE;
}
__name(modeOf, "modeOf");
__name2(modeOf, "modeOf");
__name22(modeOf, "modeOf");
async function history(env, chatId) {
  const mem = memGet("h:" + chatId);
  if (Array.isArray(mem)) return mem;
  const h = await kvGet(env, "h:" + chatId, "json");
  return Array.isArray(h) ? h : [];
}
__name(history, "history");
__name2(history, "history");
__name22(history, "history");
async function save(env, chatId, messages) {
  let out = messages.slice(-HIST_KEEP);
  let total = out.reduce((s, m) => s + String(m.content).length, 0);
  while (out.length > 2 && total > HIST_CHARS) {
    total -= String(out[0].content).length;
    out = out.slice(1);
  }
  memSet("h:" + chatId, out);
  await kvPut(env, "h:" + chatId, JSON.stringify(out));
}
__name(save, "save");
__name2(save, "save");
__name22(save, "save");
function welcome(mode) {
  return [
    "\u0623\u0647\u0644\u0627\u064B \u0628\u064A\u0643 \u0641\u064A \u0645\u064F\u062F\u0631\u0650\u0643 \u0639\u0644\u0649 \u062A\u0644\u062C\u0631\u0627\u0645.",
    "\u0627\u0643\u062A\u0628 \u0633\u0624\u0627\u0644\u0643 \u0641\u064A \u0623\u064A \u0648\u0642\u062A\u060C \u0648\u0627\u0646\u0627 \u0623\u0631\u062F \u0647\u0646\u0627 \u0628\u0646\u0641\u0633 \u0639\u0642\u0644 \u0645\u064F\u062F\u0631\u0650\u0643 \u0627\u0644\u0644\u064A \u0639\u0644\u0649 \u0627\u0644\u0645\u0648\u0642\u0639.",
    "",
    "\u0628\u0642\u064A\u062A \u0623\u0642\u062F\u0631 \u0623\u0634\u062A\u063A\u0644 \u0639\u0644\u0649 \u0627\u0644\u0644\u0627\u0628 \u062A\u0648\u0628 \u0645\u0646 \u0647\u0646\u0627: \u0642\u0648\u0644 \u00AB\u0627\u0642\u0631\u0627 \u0627\u0644\u0645\u0644\u0641 C:\\...\u00BB \u0623\u0648 \u00AB\u0627\u0641\u062A\u062D notepad\u00BB \u2014 \u0648\u0623\u064A \u062D\u0627\u062C\u0629 \u0628\u062A\u063A\u064A\u0651\u0631 \u0627\u0644\u062C\u0647\u0627\u0632 \u0628\u062A\u0637\u0644\u0628 \u0645\u0648\u0627\u0641\u0642\u062A\u0643 \u0628\u0632\u0631 \u0623\u0648\u0644.",
    "\u0648\u0623\u0641\u062A\u0643\u0631: \u00AB\u0627\u0641\u062A\u0643\u0631 \u0625\u0646 ...\u00BB \u0644\u064A\u0641\u0636\u0644 \u0645\u0639\u0627\u064A\u0627 \u0641\u064A \u0627\u0644\u0645\u0648\u0642\u0639 \u0648\u0647\u0646\u0627\u060C \u0648\u00AB/\u0630\u0627\u0643\u0631\u0629 \u0643\u0644\u0645\u0629\u00BB \u0644\u062A\u0634\u0648\u0641 \u0627\u0644\u0644\u064A \u0623\u0646\u0627 \u0641\u0627\u0643\u0631\u0647.",
    "\u0648\u0623\u0631\u0627\u0642\u0628 \u0644\u064A\u0643: \u00AB\u0631\u0627\u0642\u0628 https://... \u0643\u0644 \u0633\u0627\u0639\u0629\u00BB \u0623\u0648 \u00AB\u0631\u0627\u0642\u0628 \u0633\u0639\u0631 ...\u00BB \u0623\u0648 \u00AB\u0631\u0627\u0642\u0628 \u0627\u0644\u0645\u0644\u0641 C:\\...\u00BB \u0648\u0623\u0642\u0648\u0644\u0643 \u0623\u0648\u0644 \u0645\u0627 \u064A\u062A\u063A\u064A\u0631.",
    "",
    "\u0623\u0648\u0627\u0645\u0631:",
    "/new  \u0645\u062D\u0627\u062F\u062B\u0629 \u062C\u062F\u064A\u062F\u0629",
    "/mode short | normal | deep  \u0637\u0648\u0644 \u0627\u0644\u0631\u062F (\u0627\u0644\u0627\u0641\u062A\u0631\u0627\u0636\u064A deep)",
    "/lap  \u062D\u0627\u0644\u0629 \u0627\u0644\u0644\u0627\u0628 \u062A\u0648\u0628 \u060C /lap recent  \u0622\u062E\u0631 \u0627\u0644\u0623\u0648\u0627\u0645\u0631",
    "/\u0645\u0631\u0627\u0642\u0628\u0629  \u0627\u0644\u0644\u064A \u0628\u062A\u062A\u0627\u0628\u0639\u0647 \u060C /off \u0631\u0642\u0645  \u062A\u0648\u0642\u0641 \u060C /check \u0631\u0642\u0645  \u0627\u0641\u062D\u0635 \u062F\u0644\u0648\u0642\u062A\u064A",
    "/help  \u0627\u0644\u0631\u0633\u0627\u0644\u0629 \u062F\u064A",
    "",
    "\u062A\u062D\u062A \u0627\u0644\u0631\u062F\u0648\u062F \u0627\u0644\u0637\u0648\u064A\u0644\u0629 \u0647\u062A\u0644\u0627\u0642\u064A \u0623\u0632\u0631\u0627\u0631: \u0643\u0645\u0651\u0644\u060C \u0627\u062E\u062A\u0635\u0631\u060C \u0645\u062B\u0627\u0644.",
    "\u0627\u0644\u0648\u0636\u0639 \u0627\u0644\u062D\u0627\u0644\u064A: " + mode
  ].join("\n");
}
__name(welcome, "welcome");
__name2(welcome, "welcome");
__name22(welcome, "welcome");
async function tg(env, method, payload) {
  if (!env.TG_TOKEN) throw new Error("TG_TOKEN missing");
  const r = await fetch(`${TG_API}/bot${env.TG_TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload)
  });
  return r.json().catch(() => ({}));
}
__name(tg, "tg");
__name2(tg, "tg");
__name22(tg, "tg");
async function tgSend(env, chatId, text, extra) {
  const payload = Object.assign({ chat_id: chatId, text: String(text).slice(0, 3900) }, extra || {});
  try { return await tg(env, "sendMessage", payload); } catch (e) { return {}; }
}
async function sendLong(env, chatId, text, keyboard) {
  const chunks = splitForTelegram(text);
  for (let i = 0; i < chunks.length; i++) {
    const payload = {
      chat_id: chatId,
      text: toTelegramHtml(chunks[i]),
      parse_mode: "HTML",
      disable_web_page_preview: true
    };
    if (keyboard && i === chunks.length - 1) payload.reply_markup = keyboard;
    const res = await tg(env, "sendMessage", payload);
    try {
      const m = res && res.result;
      console.log("sent ok=" + !!(res && res.ok) + " msg_id=" + (m && m.message_id) + " kb=" + JSON.stringify(m && m.reply_markup || null));
    } catch {
    }
  }
}
__name(sendLong, "sendLong");
__name2(sendLong, "sendLong");
__name22(sendLong, "sendLong");
function toBase64(buf) {
  const bytes = new Uint8Array(buf);
  let out = "";
  for (let i = 0; i < bytes.length; i += 32768) {
    out += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
  }
  return btoa(out);
}
__name(toBase64, "toBase64");
__name2(toBase64, "toBase64");
__name22(toBase64, "toBase64");
function json(o) {
  return new Response(JSON.stringify(o), { headers: { "content-type": "application/json" } });
}
__name(json, "json");
__name2(json, "json");
__name22(json, "json");
function stripMarkers(s) {
  let t = String(s || "");
  t = t.replace(/\{\{img:[^}]*\}\}/g, "");
  t = t.replace(/\{\{ask:([^}]*)\}\}/g, (_, g) => "\n" + String(g).split("|")[0].trim() + "\n");
  t = t.replace(/\{\{quiz:([^}]*)\}\}/g, (_, g) => "\n" + String(g).split("::")[0].split("|")[0].trim() + "\n");
  t = t.replace(/\[\[modrek-confirm:[^\]]*\]\]/g, "");
  t = t.split("\n").filter((l) => !/^\s*<<[\s\S]*>?\s*$/.test(l)).join("\n");
  return t.replace(/\n{3,}/g, "\n\n").trim();
}
__name(stripMarkers, "stripMarkers");
__name2(stripMarkers, "stripMarkers");
__name22(stripMarkers, "stripMarkers");
function splitForTelegram(text) {
  const src = String(text || "").trim();
  if (src.length <= MAX_TG) return [src];
  const out = [];
  let cur = "";
  let fence = false;
  const lines = [];
  for (const line of src.split("\n")) {
    if (line.length <= MAX_TG) {
      lines.push(line);
      continue;
    }
    for (let i = 0; i < line.length; i += MAX_TG - 200) lines.push(line.slice(i, i + MAX_TG - 200));
  }
  for (const line of lines) {
    const isFence = /^\s*```/.test(line);
    if (cur.length + line.length + 1 > MAX_TG && cur.trim()) {
      out.push(fence ? cur + "\n```" : cur);
      cur = fence ? "```\n" : "";
    }
    cur += line + "\n";
    if (isFence) fence = !fence;
  }
  if (cur.trim()) out.push(cur);
  return out;
}
__name(splitForTelegram, "splitForTelegram");
__name2(splitForTelegram, "splitForTelegram");
__name22(splitForTelegram, "splitForTelegram");
var esc = /* @__PURE__ */ __name22((s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"), "esc");
function toTelegramHtml(md) {
  const parts = String(md || "").split(/```/);
  return parts.map((part, i) => {
    if (i % 2 === 1) {
      const body = part.replace(/^[a-zA-Z0-9+#-]*\n/, "");
      return "<pre>" + esc(body.replace(/\n$/, "")) + "</pre>";
    }
    let t = esc(part);
    t = t.replace(/^#{1,6}\s*(.+)$/gm, "<b>$1</b>");
    t = t.replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>");
    t = t.replace(/__([^_\n]+)__/g, "<b>$1</b>");
    t = t.replace(/==([^=\n]+)==/g, "<b>$1</b>");
    t = t.replace(/`([^`\n]+)`/g, "<code>$1</code>");
    t = t.replace(/\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2">$1</a>');
    t = t.replace(/(^|\s)\*([^*\n]+)\*(?=\s|$|[.,!?])/g, "$1<i>$2</i>");
    return t;
  }).join("");
}
__name(toTelegramHtml, "toTelegramHtml");
__name2(toTelegramHtml, "toTelegramHtml");
__name22(toTelegramHtml, "toTelegramHtml");
var __mzSched = Object.assign({}, index_default, {
  async scheduled(event, env, ctx) {
    let info = { ts: (/* @__PURE__ */ new Date()).toISOString(), due: 0, sent: 0, err: "" };
    // no per-minute heartbeat write: on the free plan that alone is 1440 KV writes a day

    try {
      const me = await tg(env, "getMe", {});
      info.me = String(me && me.result && me.result.username || "");
      const base = String(env.ENGINE_URL || ENGINE_DEFAULT).replace(/\/$/, "");
      const body = "{}";
      const hkey = await crypto.subtle.importKey("raw", new TextEncoder().encode(String(env.BOT_SECRET || "")), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      const signFor = async (b) => {
        const t = String(Math.floor(Date.now() / 1e3));
        const sg = [...new Uint8Array(await crypto.subtle.sign("HMAC", hkey, new TextEncoder().encode(t + "." + b)))].map((x) => x.toString(16).padStart(2, "0")).join("");
        return { "content-type": "application/json", "x-mz-bot": t + "." + sg };
      };
      const H = await signFor(body);
      const r = await enginePost(env, "/bot/reminders/due", body, H);
      if (!r.ok) {
        info.err = "due " + r.status;
        throw new Error("due " + r.status);
      }
      const j = await r.json().catch(() => ({}));
      const list = j && j.due || [];
      info.due = list.length;
      const sent = [];
      for (const d of list) {
        const t = await fetch(TG_API + "/bot" + env.TG_TOKEN + "/sendMessage", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ chat_id: d.chat_id, text: "\u23F0 \u062A\u0630\u0643\u064A\u0631: " + d.text })
        });
        const tj = await t.json().catch(() => ({}));
        if (tj && tj.ok) sent.push(d.id);
        if (tj && tj.error_code === 429) break;
      }
      info.sent = sent.length;
      if (sent.length) {
        const ackBody = JSON.stringify({ ids: sent });
        await enginePost(env, "/bot/reminders/ack", ackBody, await signFor(ackBody));
      }
      // Laptop results and watch alerts ride the same minute tick as the reminders.
      try {
        const pollBody = JSON.stringify({ chat_id: String(env.ADMIN_CHAT || "") });
        const pr = await enginePost(env, "/bot/laptop/poll", pollBody, await signFor(pollBody));
        const pj = await pr.json().catch(() => ({}));
        const jobs = (pj && pj.jobs) || [];
        let sentJobs = 0;
        for (const j of jobs) {
          if (j.pending) continue;
          const body = laptopResultText(j);
          const tj = await tgSend(env, String(env.ADMIN_CHAT || ""), body);
          if (tj && tj.ok) sentJobs++;
        }
        info.jobs = sentJobs;
      } catch (e) {}
      try {
        const dueBody = JSON.stringify({ chat_id: String(env.ADMIN_CHAT || "") });
        const ar = await enginePost(env, "/bot/alerts/due", dueBody, await signFor(dueBody));
        const aj = await ar.json().catch(() => ({}));
        const alerts = (aj && aj.due) || [];
        const okIds = [];
        for (const a of alerts) {
          const tj = await tgSend(env, String(env.ADMIN_CHAT || ""), String(a.text || ""), { disable_web_page_preview: true });
          if (tj && tj.ok) okIds.push(a.id);
        }
        if (okIds.length) {
          const ackA = JSON.stringify({ chat_id: String(env.ADMIN_CHAT || ""), ids: okIds });
          await enginePost(env, "/bot/alerts/ack", ackA, await signFor(ackA));
        }
        info.alerts = okIds.length;
      } catch (e) {}
    } catch (e) {
      info.err = String(e && e.message || e).slice(0, 160);
    }
    try {
      if (info.due || info.sent || info.err) await kvPut(env, "cron:last", JSON.stringify(info));
    } catch {
    }
  }
});
export {
  __mzSched as default,
  splitForTelegram,
  stripMarkers,
  toTelegramHtml
};
//# sourceMappingURL=index.js.map
