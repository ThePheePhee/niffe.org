export const dietLabels = { "meat eater": "Meat eater", vegetarian: "Vegetarian", vegan: "Vegan" };
function csvCell(value) {
  const text = String(value != null ? value : "");
  const safe = /^[\t\r\n]|^[\s\u0000-\u001f]*[=+@\-＝＋＠－]/.test(text) ? "'" + text : text;
  return '"' + safe.replace(/"/g, '""') + '"';
}
export function foodSummaryCsv(responses) {
  const rows = [["Participant", "Response", "Normal diet", "Allergies", "Preferences"]];
  for (const person of responses) {
    rows.push([
      person.name,
      person.diet ? "Submitted" : "Not submitted",
      dietLabels[person.diet],
      person.allergies,
      person.preferences
    ]);
  }
  return "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
export function attachFoodDownload(button, ctx) {
  button.onclick = async () => {
    if (button.disabled) return;
    button.disabled = true;
    try {
      const { responses } = await ctx.readFoodReport();
      if (!ctx.isCurrent()) return;
      const blob = new Blob([foodSummaryCsv(responses)], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "fire-kasina-pre-retreat-food.csv";
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 6e4);
    } catch (error) {
      if (ctx.isCurrent()) ctx.toast(error.message || "Could not download the food summary. Please try again.");
    } finally {
      button.disabled = false;
    }
  };
}
