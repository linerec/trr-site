const toggle = document.querySelector(".hamb");
function showMenu(open){
  toggle.setAttribute("aria-expanded", String(open));
  toggle.textContent = open ? "Close" : "Menu";
  document.getElementById("menu").classList.toggle("open",open);
}
toggle.onclick = () => showMenu(toggle.getAttribute("aria-expanded") !== "true");
document.querySelector("header").addEventListener("click",e => {if(e.target.closest("a"))showMenu(false)});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && document.getElementById("menu").classList.contains("open")) {
    showMenu(false);
    toggle.focus();
  }
});
