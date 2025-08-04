function doPost(e) {
  var sheet = SpreadsheetApp.openById('18CD4DZ89zWqei8RJ3nPsiXnGKljoFc6ky91jSCr6ZqA').getSheetByName('Sheet1');
  var data = JSON.parse(e.postData.contents);

  var fileUrl = "";
  var attachments = [];
  if (data.file && data.fileName && data.fileType) {
    // data.file เป็น dataURL เช่น "data:application/pdf;base64,xxxx"
    var base64String = data.file.split(',')[1];
    var blob = Utilities.newBlob(Utilities.base64Decode(base64String), data.fileType, data.fileName);
    attachments.push(blob);
    // อัปโหลดไฟล์ไปยัง Google Drive
    var folderId = "root"; // เปลี่ยนเป็นโฟลเดอร์ ID ถ้าต้องการ
    var file = DriveApp.getFolderById(folderId).createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    fileUrl = file.getUrl();
  }

  // เพิ่มลิงก์ไฟล์ใน Google Sheet
  sheet.appendRow([
    new Date(),
    data.name || "",
    data.email || "",
    data.address || "",
    data.phone || "",
    data.major || "",
    data.message || "",
    fileUrl // เพิ่มคอลัมน์ลิงก์ไฟล์
  ]);

  // ส่งอีเมลแจ้งเตือนไปยัง Gmail พร้อมแนบไฟล์ถ้ามี
  var recipient = "your-email@gmail.com"; // เปลี่ยนเป็นอีเมลที่ต้องการรับแจ้งเตือน
  var subject = "มีการส่งข้อมูลใหม่จากฟอร์มสมัครงาน";
  var body = "มีข้อมูลใหม่ถูกส่งเข้ามาใน Google Sheet ของคุณ:\n\n" +
    "ชื่อ: " + (data.name || "") + "\n" +
    "อีเมล: " + (data.email || "") + "\n" +
    "ที่อยู่: " + (data.address || "") + "\n" +
    "เบอร์โทร: " + (data.phone || "") + "\n" +
    "สาขา: " + (data.major || "") + "\n" +
    "ข้อความ: " + (data.message || "") +
    (fileUrl ? ("\nไฟล์แนบ: " + fileUrl) : "");

  // ไม่แนบไฟล์ในอีเมล ให้ส่งแค่ลิงก์ไฟล์ Google Drive ใน body
  MailApp.sendEmail(recipient, subject, body);

  return ContentService.createTextOutput(
    JSON.stringify({ result: 'success' })
  ).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  return ContentService.createTextOutput("Web App is running.");
}