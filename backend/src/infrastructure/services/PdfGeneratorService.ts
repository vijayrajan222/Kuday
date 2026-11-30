import PDFDocument from "pdfkit";
import type { IPdfGeneratorService } from "@application/interfaces/services/IPdfGeneratorService";
import type { AgreementResponseDto } from "@application/dto/agreement/AgreementResponseDto";

const COLORS = {
  ink: "#172033",
  navy: "#172554",
  blue: "#315A8C",
  muted: "#64748B",
  line: "#D9E1EC",
  pale: "#F4F7FB",
  white: "#FFFFFF",
};

export class PdfGeneratorService implements IPdfGeneratorService {
  async generateAgreementPdf(agreement: AgreementResponseDto): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({
        margin: 54,
        size: "A4",
        info: {
          Title: `Roommate Agreement - ${agreement.id}`,
          Author: "Kuday Room Rentals",
          Subject: "Residential Roommate Agreement",
        },
      });

      const buffers: Buffer[] = [];
      doc.on("data", (chunk: Buffer) => buffers.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(buffers)));
      doc.on("error", reject);

      const margin = doc.page.margins.left;
      const contentWidth = doc.page.width - margin - doc.page.margins.right;
      const bottomLimit = doc.page.height - doc.page.margins.bottom - 18;
      const hostName =
        `${agreement.host?.firstName || ""} ${agreement.host?.lastName || ""}`.trim() || "Host";
      const tenantName =
        `${agreement.seeker?.firstName || ""} ${agreement.seeker?.lastName || ""}`.trim() || "Tenant";
      const reference = `KUDAY-AGR-${agreement.id.slice(-8).toUpperCase()}`;

      doc.on("pageAdded", () => {
        const savedX = doc.x;
        const savedY = doc.y;
        const footerY = doc.page.height - 38;
        doc.save();
        doc.font("Helvetica-Bold").fontSize(7.5).fillColor(COLORS.muted).text("KUDAY  /  ROOMMATE AGREEMENT", margin, 27, { characterSpacing: 0.8, lineBreak: false });
        doc.strokeColor(COLORS.line).lineWidth(0.6).moveTo(margin, 42).lineTo(doc.page.width - margin, 42).stroke();
        doc.strokeColor(COLORS.line).lineWidth(0.6).moveTo(margin, footerY - 8).lineTo(doc.page.width - margin, footerY - 8).stroke();
        doc.font("Helvetica").fontSize(7.5).fillColor(COLORS.muted).text(reference, margin, footerY, { lineBreak: false });
        doc.restore();
        doc.x = savedX;
        doc.y = savedY;
      });

      const ensureSpace = (height: number) => {
        if (doc.y + height > bottomLimit) doc.addPage();
      };

      const sectionHeading = (number: string, title: string) => {
        ensureSpace(105);
        const y = doc.y;
        doc.roundedRect(margin, y, 27, 25, 6).fill(COLORS.navy);
        doc
          .font("Helvetica-Bold")
          .fontSize(10)
          .fillColor(COLORS.white)
          .text(number, margin, y + 7, { width: 27, align: "center", lineBreak: false });
        doc
          .font("Helvetica-Bold")
          .fontSize(11)
          .fillColor(COLORS.navy)
          .text(title.toUpperCase(), margin + 38, y + 6, { width: contentWidth - 38 });
        doc
          .strokeColor(COLORS.line)
          .lineWidth(0.8)
          .moveTo(margin, y + 33)
          .lineTo(margin + contentWidth, y + 33)
          .stroke();
        doc.y = y + 45;
      };

      const paragraph = (text: string, options: { font?: string; size?: number; color?: string } = {}) => {
        const font = options.font || "Helvetica";
        const size = options.size || 10;
        doc.font(font).fontSize(size);
        const height = doc.heightOfString(text, { width: contentWidth, lineGap: 3 });
        ensureSpace(height + 12);
        doc
          .font(font)
          .fontSize(size)
          .fillColor(options.color || COLORS.ink)
          .text(text, margin, doc.y, { width: contentWidth, lineGap: 3 });
        doc.x = margin;
        doc.moveDown(0.65);
      };

      const infoCard = (x: number, y: number, width: number, label: string, name: string, email: string) => {
        const height = 78;
        doc.roundedRect(x, y, width, height, 8).fillAndStroke(COLORS.pale, COLORS.line);
        doc
          .font("Helvetica-Bold")
          .fontSize(8)
          .fillColor(COLORS.blue)
          .text(label.toUpperCase(), x + 12, y + 11, { width: width - 24 });
        doc
          .font("Helvetica-Bold")
          .fontSize(11)
          .fillColor(COLORS.ink)
          .text(name, x + 12, y + 27, { width: width - 24, height: 18, ellipsis: true });
        doc
          .font("Helvetica")
          .fontSize(8.5)
          .fillColor(COLORS.muted)
          .text(email || "Email not provided", x + 12, y + 51, { width: width - 24, height: 14, ellipsis: true });
      };

      const addRule = (text: string, label?: string) => {
        const body = label ? `${label}: ${text}` : text;
        doc.font("Helvetica").fontSize(9.5);
        const height = doc.heightOfString(body, { width: contentWidth - 28, lineGap: 3 }) + 20;
        ensureSpace(height + 4);
        const y = doc.y;
        doc.roundedRect(margin, y, contentWidth, height, 6).fill(COLORS.pale);
        doc.rect(margin, y + 7, 3, height - 14).fill(COLORS.blue);
        doc
          .font("Helvetica")
          .fontSize(9.5)
          .fillColor(COLORS.ink)
          .text(body, margin + 14, y + 9, { width: contentWidth - 28, lineGap: 3 });
        doc.y = y + height + 7;
      };

      // First-page title panel
      doc.rect(0, 0, doc.page.width, 116).fill(COLORS.navy);
      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .fillColor("#B9C9E2")
        .text("KUDAY  /  ROOMMATE AGREEMENTS", margin, 27, { characterSpacing: 1.2 });
      doc
        .font("Helvetica-Bold")
        .fontSize(19)
        .fillColor(COLORS.white)
        .text("RESIDENTIAL ROOMMATE AGREEMENT", margin, 48, { width: contentWidth });
      doc
        .font("Helvetica")
        .fontSize(9)
        .fillColor("#D5DFEF")
        .text(`${reference}  |  Revision ${agreement.revision || 1}`, margin, 80, { width: contentWidth });
      doc.y = 137;

      const finalizedDate = agreement.lockedAt
        ? new Date(agreement.lockedAt).toLocaleDateString("en-IN", { dateStyle: "long" })
        : undefined;
      paragraph(
        finalizedDate
          ? `This document records the agreed residential terms between the parties below. Finalized on ${finalizedDate}.`
          : "This document records the residential terms agreed by the parties below.",
        { size: 10, color: COLORS.muted }
      );

      sectionHeading("01", "The Parties");
      const gap = 14;
      const cardWidth = (contentWidth - gap) / 2;
      const partiesY = doc.y;
      ensureSpace(90);
      infoCard(margin, partiesY, cardWidth, "Host / Lessor", hostName, agreement.host?.email || "");
      infoCard(margin + cardWidth + gap, partiesY, cardWidth, "Tenant / Lessee", tenantName, agreement.seeker?.email || "");
      doc.y = partiesY + 91;

      sectionHeading("02", "The Premises");
      const premisesTitle = agreement.room?.title || agreement.room?.roomType || "Residential room";
      const premisesAddress = agreement.room?.location || "Address not provided";
      const premisesText = `${premisesTitle}\n${premisesAddress}`;
      doc.font("Helvetica").fontSize(9.5);
      const premisesHeight = Math.max(61, doc.heightOfString(premisesText, { width: contentWidth - 26, lineGap: 3 }) + 24);
      ensureSpace(premisesHeight + 4);
      const premisesY = doc.y;
      doc.roundedRect(margin, premisesY, contentWidth, premisesHeight, 7).fillAndStroke(COLORS.pale, COLORS.line);
      doc.font("Helvetica-Bold").fontSize(8).fillColor(COLORS.blue).text("PROPERTY", margin + 13, premisesY + 10);
      doc.font("Helvetica-Bold").fontSize(10).fillColor(COLORS.ink).text(premisesTitle, margin + 13, premisesY + 23, { width: contentWidth - 26 });
      doc.font("Helvetica").fontSize(9).fillColor(COLORS.muted).text(premisesAddress, margin + 13, doc.y + 2, { width: contentWidth - 26 });
      doc.y = premisesY + premisesHeight + 13;

      sectionHeading("03", "Agreed Terms");
      const terms = agreement.commonTerms;
      const termRows: Array<[string, string]> = [
        ["Monthly rent", `INR ${terms.rent.toLocaleString("en-IN")} per month`],
        ["Security deposit", `INR ${terms.deposit.toLocaleString("en-IN")}`],
        ["Move-in date", terms.moveInDate],
        ["Tenancy duration", `${terms.durationMonths} months`],
        ["Notice period", `${terms.noticePeriodDays} days`],
        ["Rent due", `On or before day ${terms.paymentDueDay} of each month`],
        ["Utilities", terms.utilities],
      ];
      for (const [index, [label, value]] of termRows.entries()) {
        doc.font("Helvetica").fontSize(9);
        const valueHeight = doc.heightOfString(value, { width: contentWidth - 178, lineGap: 2 });
        const rowHeight = Math.max(30, valueHeight + 14);
        ensureSpace(rowHeight + 2);
        const y = doc.y;
        doc.roundedRect(margin, y, contentWidth, rowHeight, 4).fill(index % 2 === 0 ? COLORS.pale : COLORS.white);
        doc.font("Helvetica-Bold").fontSize(8.5).fillColor(COLORS.muted).text(label, margin + 10, y + 9, { width: 145 });
        doc.font("Helvetica").fontSize(9).fillColor(COLORS.ink).text(value, margin + 160, y + 8, { width: contentWidth - 170, lineGap: 2 });
        doc.y = y + rowHeight + 2;
      }
      doc.moveDown(0.8);

      sectionHeading("04", "Host Obligations");
      if (agreement.hostObligations?.length) {
        agreement.hostObligations.forEach((item) => addRule(item));
      } else {
        paragraph("No additional host obligations were recorded.", { size: 9.5, color: COLORS.muted });
      }

      sectionHeading("05", "Tenant Obligations");
      if (agreement.seekerObligations?.length) {
        agreement.seekerObligations.forEach((item) => addRule(item));
      } else {
        paragraph("No additional tenant obligations were recorded.", { size: 9.5, color: COLORS.muted });
      }

      const acceptedClauses = (agreement.customClauses || []).filter((clause) => clause.status === "accepted");
      if (acceptedClauses.length) {
        sectionHeading("06", "Additional Agreed Clauses");
        acceptedClauses.forEach((clause, index) => addRule(clause.finalText, `Clause ${index + 1}`));
      }

      sectionHeading(acceptedClauses.length ? "07" : "06", "Confirmation and Acceptance");
      paragraph(
        "Each party confirms that they have reviewed the terms in this document and accepted the agreement recorded below.",
        { size: 9.5 }
      );

      const acceptanceTime = (value?: string | null, fallback?: string) =>
        value ? new Date(value).toLocaleString("en-IN") : fallback || "Acceptance recorded in the agreement history";
      const hostAcceptedAt = acceptanceTime(
        agreement.acceptanceTimestamps?.host,
        agreement.lockedAt ? `Finalized ${new Date(agreement.lockedAt).toLocaleString("en-IN")}` : undefined
      );
      const tenantAcceptedAt = acceptanceTime(
        agreement.acceptanceTimestamps?.seeker,
        agreement.lockedAt ? `Finalized ${new Date(agreement.lockedAt).toLocaleString("en-IN")}` : undefined
      );
      const signatureHeight = 92;
      ensureSpace(signatureHeight + 4);
      const signatureY = doc.y;
      const drawAcceptanceCard = (x: number, label: string, name: string, acceptedAt: string) => {
        doc.roundedRect(x, signatureY, cardWidth, signatureHeight, 8).fillAndStroke(COLORS.pale, COLORS.line);
        doc.font("Helvetica-Bold").fontSize(8).fillColor(COLORS.blue).text(label.toUpperCase(), x + 12, signatureY + 12, { width: cardWidth - 24 });
        doc.font("Helvetica-Bold").fontSize(10).fillColor(COLORS.ink).text(name, x + 12, signatureY + 29, { width: cardWidth - 24, height: 16, ellipsis: true });
        doc.font("Helvetica").fontSize(8).fillColor(COLORS.muted).text(`Accepted: ${acceptedAt}`, x + 12, signatureY + 51, { width: cardWidth - 24, height: 30, lineGap: 2 });
      };
      drawAcceptanceCard(margin, "Host / Lessor", hostName, hostAcceptedAt);
      drawAcceptanceCard(margin + cardWidth + gap, "Tenant / Lessee", tenantName, tenantAcceptedAt);
      doc.y = signatureY + signatureHeight + 18;

      paragraph(
        "This document records the agreement between the parties. It is not a substitute for any registration, stamp duty, or other formality required by applicable law.",
        { size: 8, color: COLORS.muted }
      );

      doc.end();
    });
  }
}
