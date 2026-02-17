import jsPDF from 'jspdf';
import 'jspdf-autotable';
import 'jspdf-autotable';
// import logo from '../assets/logo.png'; // Logo placeholder

export const generateCaseReport = (caseData, investigations, evidence, analysis) => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.width;
    const pageHeight = doc.internal.pageSize.height;

    // --- Helper: Add Footer with Page Numbers ---
    const addFooter = (pageNo) => {
        doc.setFontSize(8);
        doc.setTextColor(150);
        doc.text(`CONFIDENTIAL - INTELLIGENCE REPORT - CASE #${caseData.case_number}`, 15, pageHeight - 10);
        doc.text(`Page ${pageNo}`, pageWidth - 20, pageHeight - 10, { align: 'right' });
    };

    // --- PAGE 1: COVER PAGE ---
    // Background Dark Overlay (Simulated with dark rect if printed, but standard white usually preferred for docs. We'll stick to clean professional look)

    // Title
    doc.setFont("helvetica", "bold");
    doc.setFontSize(24);
    doc.setTextColor(41, 128, 185); // Professional Blue
    doc.text("INTELLIGENCE DOSSIER", pageWidth / 2, 80, { align: "center" });

    doc.setFontSize(16);
    doc.setTextColor(60);
    doc.text(`CASE FILE: ${caseData.case_number}`, pageWidth / 2, 95, { align: "center" });

    doc.setFontSize(14);
    doc.setTextColor(0);
    doc.text(caseData.title.toUpperCase(), pageWidth / 2, 110, { align: "center" });

    // Classification Box
    doc.setFillColor(231, 76, 60); // Red
    doc.rect(pageWidth / 2 - 40, 130, 80, 10, 'F');
    doc.setTextColor(255);
    doc.setFontSize(10);
    doc.text("TOP SECRET / NOFORN", pageWidth / 2, 136, { align: "center" });

    // Meta Info
    doc.setTextColor(0);
    doc.setFontSize(10);
    doc.text(`GENERATED: ${new Date().toLocaleString().toUpperCase()}`, pageWidth / 2, 200, { align: "center" });
    doc.text(`PRIMARY SUBJECT: ${caseData.primary_subject}`, pageWidth / 2, 210, { align: "center" });
    doc.text("PREPARED BY: CYBERHAWK INTELLIGENCE UNIT", pageWidth / 2, 220, { align: "center" });

    addFooter(1);

    // --- PAGE 2: EXECUTIVE SUMMARY ---
    doc.addPage();
    let yPos = 20;

    doc.setFontSize(16);
    doc.setTextColor(41, 128, 185);
    doc.text("EXECUTIVE SUMMARY", 15, yPos);
    yPos += 10;

    // AI Analysis Content
    doc.setFontSize(10);
    doc.setTextColor(0);

    const summaryText = analysis && analysis.analysis_data && analysis.analysis_data.summary
        ? analysis.analysis_data.summary
        : (caseData.description || "No analysis summary available.");

    const splitSummary = doc.splitTextToSize(summaryText, pageWidth - 30);
    doc.text(splitSummary, 15, yPos);
    yPos += (splitSummary.length * 5) + 10;

    // Key Findings (if from AI)
    if (analysis && analysis.analysis_data && analysis.analysis_data.key_findings) {
        doc.setFontSize(12);
        doc.setFont("helvetica", "bold");
        doc.text("KEY FINDINGS", 15, yPos);
        yPos += 8;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);

        analysis.analysis_data.key_findings.forEach(finding => {
            const findingText = `• ${finding}`;
            const splitFinding = doc.splitTextToSize(findingText, pageWidth - 30);

            if (yPos + (splitFinding.length * 5) > pageHeight - 20) {
                doc.addPage();
                yPos = 20;
            }
            doc.text(splitFinding, 15, yPos);
            yPos += (splitFinding.length * 5) + 2;
        });
        yPos += 10;
    }

    addFooter(2);

    // --- PAGE 3: INVESTIGATION LOG ---
    doc.addPage();
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(41, 128, 185);
    doc.text("INVESTIGATION LOG", 15, 20);

    const invData = investigations.map(inv => [
        new Date(inv.created_at).toLocaleDateString(),
        inv.query_type.toUpperCase(),
        inv.query_value,
        inv.status,
        inv.is_suspect ? "YES" : "NO"
    ]);

    doc.autoTable({
        head: [['Date', 'Type', 'Target', 'Status', 'Suspect']],
        body: invData,
        startY: 30,
        theme: 'grid',
        headStyles: { fillColor: [41, 128, 185], textColor: 255 },
        styles: { fontSize: 8 },
        columnStyles: {
            4: { textColor: [231, 76, 60], fontStyle: 'bold' } // Highlight Suspect column
        }
    });

    addFooter(3);

    // --- PAGE 4: EVIDENCE INVENTORY ---
    doc.addPage();
    doc.setFontSize(16);
    doc.setTextColor(41, 128, 185);
    doc.text("EVIDENCE INVENTORY", 15, 20);

    const evData = evidence.map(ev => [
        ev.title,
        ev.type.toUpperCase(),
        new Date(ev.created_at).toLocaleDateString(),
        ev.description ? (ev.description.substring(0, 50) + (ev.description.length > 50 ? '...' : '')) : 'N/A'
    ]);

    doc.autoTable({
        head: [['Title', 'Type', 'Date Acquired', 'Description']],
        body: evData,
        startY: 30,
        theme: 'striped',
        headStyles: { fillColor: [142, 68, 173], textColor: 255 }, // Purple header
        styles: { fontSize: 8 },
    });

    addFooter(4);

    // Save
    doc.save(`CASE_REPORT_${caseData.case_number}.pdf`);
};
