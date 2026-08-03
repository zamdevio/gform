import { describe, expect, it } from "vitest";
import { DOCS_SITE_ORIGIN, docsCommandUrl, docsPageUrl } from "../docs.js";
import {
  FORM_CONFIG_SCHEMA_REPO_PATH,
  GITHUB_REPO_ORIGIN,
  formConfigSchemaBlobUrl,
  githubBlobUrl,
} from "../github.js";

describe("docs URLs", () => {
  it("builds page and command URLs from DOCS_SITE_ORIGIN", () => {
    expect(docsPageUrl("schema")).toBe(`${DOCS_SITE_ORIGIN}/schema`);
    expect(docsCommandUrl("edit")).toBe(`${DOCS_SITE_ORIGIN}/commands/edit`);
    expect(docsPageUrl("/agents.md")).toBe(`${DOCS_SITE_ORIGIN}/agents`);
  });
});

describe("github URLs", () => {
  it("builds blob URLs from GITHUB_REPO_ORIGIN", () => {
    expect(githubBlobUrl(FORM_CONFIG_SCHEMA_REPO_PATH)).toBe(
      `${GITHUB_REPO_ORIGIN}/blob/main/${FORM_CONFIG_SCHEMA_REPO_PATH}`,
    );
    expect(formConfigSchemaBlobUrl()).toBe(
      githubBlobUrl(FORM_CONFIG_SCHEMA_REPO_PATH),
    );
  });
});
