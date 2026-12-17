const sectionFilter = document.getElementById("sectionFilter");
const sessionList = document.getElementById("sessionList");
const createSessionBtn = document.getElementById("createSessionBtn");

// Filter the session card based on the selected section.
sectionFilter.addEventListener("change", function () {
  const selectedSection = sectionFilter.value;
  const sessionCards = sessionList.querySelectorAll(".session-card");
  let visibleCount = 0;

  sessionCards.forEach(function (card) {
    const cardSection = card.dataset.section;
    const shouldShow =
      selectedSection === "all" || cardSection === selectedSection;

    card.hidden = !shouldShow;

    if (shouldShow) {
      visibleCount++;
    }
  });

  let emptyMessage = sessionList.querySelector(".empty-message");

  if (visibleCount === 0) {
    if (!emptyMessage) {
      emptyMessage = document.createElement("div");
      emptyMessage.className = "empty-message";
      emptyMessage.textContent = "No sessions found for this section.";
      sessionList.appendChild(emptyMessage);
    }
  } else if (emptyMessage) {
    emptyMessage.remove();
  }
});

// Simple starter interaction for the Create Session button.
createSessionBtn.addEventListener("click", function () {
  alert("Create Session page is not included yet. This dashboard is the first page.");
});
