Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
base = fso.GetParentFolderName(WScript.ScriptFullName)
distIndex = base & "\dist\index.html"
serverScript = base & "\serve-keyflow.mjs"
port = "4173"
url = "http://127.0.0.1:" & port & "/"

If Not fso.FileExists(distIndex) Then
  sh.Run "cmd /c cd /d """ & base & """ && npm run build", 1, True
End If

If Not fso.FileExists(distIndex) Then
  MsgBox "KeyFlow build not found at: " & distIndex, 16, "KeyFlow"
  WScript.Quit 1
End If

' Start local server (hidden). If it's already running, Node will exit harmlessly.
On Error Resume Next
sh.Run "node """ & serverScript & """", 0, False
On Error Goto 0

' Give server a moment to start
WScript.Sleep 700

' Open in app mode when possible
edge = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
edge2 = "C:\Program Files\Microsoft\Edge\Application\msedge.exe"
chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe"
chrome2 = "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"

If fso.FileExists(edge) Then
  sh.Run """" & edge & """ --app=" & url, 1, False
ElseIf fso.FileExists(edge2) Then
  sh.Run """" & edge2 & """ --app=" & url, 1, False
ElseIf fso.FileExists(chrome) Then
  sh.Run """" & chrome & """ --app=" & url, 1, False
ElseIf fso.FileExists(chrome2) Then
  sh.Run """" & chrome2 & """ --app=" & url, 1, False
Else
  sh.Run url, 1, False
End If
