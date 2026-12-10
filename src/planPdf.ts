import { toCanvas } from "html-to-image";
import { jsPDF } from "jspdf";

export async function downloadRoomPdf(room: HTMLElement, planName: string) {
  const width = room.offsetWidth;
  const height = room.offsetHeight;
  const diagram = await toCanvas(room, {
    backgroundColor: "#fff",
    pixelRatio: Math.min(2, 4096 / Math.max(width, height)),
    skipFonts: true,
  });
  const pdf = new jsPDF({ orientation: width >= height ? "landscape" : "portrait", format: "a4", compress: true });
  const margin = 10;
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const scale = Math.min((pageWidth - margin * 2) / width, (pageHeight - margin * 2) / height);
  const imageWidth = width * scale;
  const imageHeight = height * scale;
  const filename = planName.replace(/[<>:"/\\|?*\p{Cc}]/gu, "-").trim() || "Seating plan";

  pdf.addImage(diagram, "PNG", (pageWidth - imageWidth) / 2, (pageHeight - imageHeight) / 2, imageWidth, imageHeight);
  pdf.save(`${filename}.pdf`);
}
