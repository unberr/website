const svgNS = "http://www.w3.org/2000/svg";

function svgElement<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attributes: Record<string, string>,
): SVGElementTagNameMap[K] {
  const element = document.createElementNS(svgNS, tag);
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }
  return element;
}

function copyIcon(): SVGSVGElement {
  const svg = svgElement("svg", {
    class: "action",
    width: "16",
    height: "16",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": "1.8",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true",
  });
  const copied = svgElement("g", { class: "copy-symbol" });
  copied.append(
    svgElement("rect", { x: "8", y: "8", width: "13", height: "13", rx: "2" }),
    svgElement("path", { d: "M15 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2" }),
  );
  svg.append(
    copied,
    svgElement("path", { class: "check-symbol", d: "M4 12l5 5L20 6" }),
  );
  return svg;
}

function enableCopy(
  button: HTMLButtonElement,
  source: HTMLElement,
  status: HTMLElement,
  confirmation: string,
  fallback: string,
): void {
  const title = button.title;
  button.append(copyIcon());
  let timer: number | undefined;
  button.addEventListener("click", async () => {
    window.clearTimeout(timer);
    try {
      await navigator.clipboard.writeText(source.textContent ?? "");
      button.classList.add("copied");
      status.textContent = confirmation;
    } catch {
      window.getSelection()?.selectAllChildren(source);
      button.classList.remove("copied");
      status.textContent = fallback;
    }
    button.title = status.textContent ?? "";
    timer = window.setTimeout(() => {
      button.classList.remove("copied");
      button.title = title;
      status.textContent = "";
    }, 2200);
  });
}

const discord = document.getElementById("discord");
if (discord instanceof HTMLButtonElement) {
  const username = discord.querySelector<HTMLElement>(".username");
  const status = document.getElementById("discord-status");
  if (username && status) {
    enableCopy(discord, username, status, "Username copied!", "Copy manually: " + username.textContent);
  }
}

document.querySelectorAll<HTMLElement>("article pre > code").forEach((code, index) => {
  const box = code.parentElement;
  if (!box) return;
  const wrapper = document.createElement("div");
  wrapper.className = "code-box";
  box.before(wrapper);
  wrapper.append(box);

  const button = document.createElement("button");
  button.type = "button";
  button.className = "copy-code";
  button.title = "Copy code";
  button.setAttribute("aria-label", "Copy code block " + (index + 1));
  const status = document.createElement("span");
  status.className = "copy-status";
  status.setAttribute("role", "status");
  wrapper.append(button, status);

  enableCopy(button, code, status, "Copied!", "Code selected. Copy manually.");
});
