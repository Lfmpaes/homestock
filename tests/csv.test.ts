// CSV escaping tests (WP8). One block keeps names out of the global scope shared by the other test scripts.
{
  const assert: typeof import("node:assert/strict") = require("node:assert/strict");
  const { describe, test } = require("node:test") as typeof import("node:test");
  const { csvCell, toCsv } = require("../lib/csv.ts") as typeof import("../lib/csv");

  describe("csv export", () => {
    test("quotes text and doubles embedded quotes", () => {
      assert.equal(csvCell("plain"), '"plain"');
      assert.equal(csvCell('say "hi"'), '"say ""hi"""');
      assert.equal(csvCell("a,b"), '"a,b"');
      assert.equal(csvCell("line\nbreak"), '"line\nbreak"');
    });

    test("neutralizes spreadsheet formulas in text", () => {
      assert.equal(csvCell("=1+1"), `"'=1+1"`);
      assert.equal(csvCell("+SUM(A1)"), `"'+SUM(A1)"`);
      assert.equal(csvCell("-2+3"), `"'-2+3"`);
      assert.equal(csvCell("@cmd"), `"'@cmd"`);
      assert.equal(csvCell("\t=1"), `"'\t=1"`);
      assert.equal(csvCell("\r=1"), `"'\r=1"`);
      assert.equal(csvCell('=HYPERLINK("http://evil","x")'), `"'=HYPERLINK(""http://evil"",""x"")"`);
    });

    test("only a leading trigger character is neutralized", () => {
      assert.equal(csvCell("milk = good"), '"milk = good"');
      assert.equal(csvCell("2-pack"), '"2-pack"');
      assert.equal(csvCell("user@example.com"), '"user@example.com"');
    });

    test("finite numbers are bare numeric values, including negatives; text that looks numeric is still protected", () => {
      assert.equal(csvCell(3), "3");
      assert.equal(csvCell(-3), "-3");
      assert.equal(csvCell(0.5), "0.5");
      assert.equal(csvCell("-3"), `"'-3"`);
      assert.equal(csvCell(Number.NaN), '""');
      assert.equal(csvCell(Number.POSITIVE_INFINITY), '""');
    });

    test("empty values and booleans", () => {
      assert.equal(csvCell(null), '""');
      assert.equal(csvCell(undefined), '""');
      assert.equal(csvCell(""), '""');
      assert.equal(csvCell(true), '"true"');
    });

    test("builds rows separated by CRLF", () => {
      assert.equal(
        toCsv([
          ["Item", "Stock"],
          ["=cmd|' /C calc'!A0", 2],
          ["Rice", null]
        ]),
        `"Item","Stock"\r\n"'=cmd|' /C calc'!A0",2\r\n"Rice",""`
      );
    });
  });
}
