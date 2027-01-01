const wave = document.querySelector(".wave");
for (let i = 0; i < 48; i++) {
    const line = document.createElementNS("http://www.w3.org/2000/svg", "path");
    line.setAttribute("d", `M${i * 9} 720 C680 ${610 - i * 6} 740 ${140 + i * 12} 1100 ${310 + i * 5} S1420 ${170 - i * 6} 1520 ${50 + i * 6}`);
    line.setAttribute("stroke-opacity", 0.12 + i * 0.006);
    wave.appendChild(line);
}
