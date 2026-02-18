<template>
  <v-container>
    <!-- Action Bar -->
    <v-row class="mb-4">
      <v-col class="d-flex justify-end align-center">
        <v-text-field
          v-model="search"
          label="Search Stock"
          prepend-inner-icon="mdi-magnify"
          append-inner-icon="mdi-close"
          @click:append-inner="search = ''"
          variant="outlined"
          hide-details
          density="compact"
          class="mr-4"
          style="max-width: 350px"
        />
        <v-btn color="primary" @click="openDialog()" prepend-icon="mdi-plus"> Add Stock </v-btn>
      </v-col>
    </v-row>

    <!-- Stock Table -->
    <v-card>
      <v-data-table-virtual
        :headers="headers"
        :items="filteredStock"
        :items-per-page="12"
        :search="search"
        item-value="id"
        class="elevation-1 text-capitalize"
      >
        <template #item.type="{ item }">
          <v-img v-if="item.type === 'jar'" src="/images/jar.png" alt="Jar" width="40" height="40" />
          <v-img v-else src="/images/jug.png" alt="Jug" width="40" height="40" />
        </template>

        <template #item.actions="{ item }">
          <v-btn icon @click="openDialog(item)">
            <v-icon>mdi-pencil</v-icon>
          </v-btn>
          <v-btn icon color="red" @click="confirmDelete(item)">
            <v-icon>mdi-delete</v-icon>
          </v-btn>
        </template>

        <template #item.created_at="{ item }">{{ formatDate(item.created_at) }}</template>
        <template #item.updated_at="{ item }">{{ formatDate(item.updated_at) }}</template>
      </v-data-table-virtual>

      <!-- Add/Edit Dialog -->
      <v-dialog v-model="dialog" max-width="500px" persistent>
        <v-card class="drop-shadow-lg rounded-lg pa-4">
          <v-card-title class="text-h6">
            {{ isEdit ? 'Edit' : 'Add' }} Stock
          </v-card-title>

          <v-form ref="formRef">
            <v-card-text>
              <v-radio-group v-model="form.type" :rules="[rules.required]" class="text-center" @change="updatePreview">
                <div class="d-flex justify-space-around">
                  <div class="text-center" @click="form.type = 'jar'; updatePreview()" style="cursor: pointer; width: 60px">
                    <img src="/images/jar.png" alt="Jar" height="80" :class="form.type === 'jar' ? 'border border-primary rounded' : ''" />
                    <v-radio label="Jar" value="jar" hide-details density="compact" color="primary" />
                  </div>
                  <div class="text-center" @click="form.type = 'jug'; updatePreview()" style="cursor: pointer; width: 60px">
                    <img src="/images/jug.png" alt="Jug" height="80" :class="form.type === 'jug' ? 'border border-primary rounded' : ''" />
                    <v-radio label="Jug" value="jug" hide-details density="compact" color="primary" />
                  </div>
                </div>
              </v-radio-group>

              <v-text-field
                v-if="form.type === 'jug'"
                label="Color"
                v-model="form.color"
                :rules="[rules.required]"
                variant="outlined"
                class="mt-4"
                @input="updatePreview"
              />

              <v-row>
                <v-col cols="12" sm="6">
                  <v-text-field
                    label="Quantity to Add"
                    type="number"
                    v-model.number="form.quantity"
                    :rules="[rules.required, rules.digitsOnly]"
                    variant="outlined"
                    class="mt-4"
                    @input="updatePreview"
                  />
                </v-col>

                <v-col cols="12" sm="6">
                  <v-text-field
                    v-if="form.type"
                    label="Total (after save)"
                    :model-value="calculatedTotal"
                    readonly
                    variant="outlined"
                    class="mt-4"
                  />
                </v-col>
              </v-row>
            </v-card-text>

            <v-card-actions>
              <v-spacer></v-spacer>
              <v-btn text @click="dialog = false">Cancel</v-btn>
              <v-btn color="primary" @click="saveStock" variant="flat">Save</v-btn>
            </v-card-actions>
          </v-form>
        </v-card>
      </v-dialog>

      <!-- Delete Confirmation -->
      <v-dialog v-model="deleteDialog" max-width="400px" persistent>
        <v-card>
          <v-card-title class="text-h6">Confirm Delete</v-card-title>
          <v-card-text>Are you sure you want to delete this stock item?</v-card-text>
          <v-card-actions>
            <v-spacer></v-spacer>
            <v-btn text @click="deleteDialog = false">Cancel</v-btn>
            <v-btn color="red" @click="performDelete">Delete</v-btn>
          </v-card-actions>
        </v-card>
      </v-dialog>

      <v-snackbar v-model="snackbar.show" :color="snackbar.color" timeout="3000" location="top right">
        {{ snackbar.message }}
      </v-snackbar>
    </v-card>
  </v-container>
</template>

<script setup>
import { ref, onMounted, computed } from 'vue'
import axios from 'axios'
import { rules } from '@/utils/validationRules'

const API = 'http://localhost:5000/api/stock'

const dialog = ref(false)
const deleteDialog = ref(false)
const isEdit = ref(false)
const stockList = ref([])
const search = ref('')
const deleteId = ref(null)
const formRef = ref(null)

const snackbar = ref({ show: false, message: '', color: 'success' })
const showToast = (message, color = 'success') => (snackbar.value = { message, color, show: true })

const form = ref({ id: null, type: '', color: '', quantity: '' })
const previewTotal = ref(0)

const headers = [
  { title: 'ID', key: 'id' },
  { title: 'Type', key: 'type' },
  { title: 'Color', key: 'color' },
  { title: 'Quantity', key: 'quantity' },
  { title: 'Actions', key: 'actions', sortable: false },
  { title: 'Updated At', key: 'updated_at' },
  { title: 'Created At', key: 'created_at' },
]

const formatDate = (d) => new Date(d).toLocaleString('en-GB')

const fetchStockItems = async () => {
  try {
    const { data } = await axios.get(API)
    stockList.value = Array.isArray(data) ? data.sort((a, b) => b.id - a.id) : []
  } catch (e) {
    showToast('Failed to fetch stock', 'error')
  }
}

const openDialog = (item = null) => {
  if (item) {
    form.value = { ...item }
    isEdit.value = true
  } else {
    form.value = { id: null, type: '', color: '', quantity: '' }
    isEdit.value = false
  }
  updatePreview()
  dialog.value = true
}

const updatePreview = () => {
  if (!form.value.type) { previewTotal.value = 0; return }
  if (form.value.type === 'jar') {
    const existing = stockList.value.filter(s => s.type === 'jar')
    const currentTotal = existing.reduce((s, i) => s + (i.quantity || 0), 0)
    previewTotal.value = currentTotal + (Number(form.value.quantity) || 0)
  } else if (form.value.type === 'jug') {
    const existing = stockList.value.filter(s => s.type === 'jug' && (s.color || '').toLowerCase() === (form.value.color || '').toLowerCase())
    const currentTotal = existing.reduce((s, i) => s + (i.quantity || 0), 0)
    previewTotal.value = currentTotal + (Number(form.value.quantity) || 0)
  }
}

const calculatedTotal = computed(() => previewTotal.value)

const saveStock = async () => {
  const { valid } = await formRef.value.validate()
  if (!valid) { showToast('Please fill required fields correctly', 'error'); return }

  try {
    if (isEdit.value) {
      await axios.put(`${API}/${form.value.id}`, {
        type: form.value.type,
        color: form.value.type === 'jug' ? form.value.color : null,
        quantity: form.value.quantity
      })
      showToast('Stock updated')
    } else {
      // Acts as a PURCHASE
      await axios.post(API, {
        type: form.value.type,
        color: form.value.type === 'jug' ? form.value.color : null,
        quantity: form.value.quantity
      })
      showToast('Stock added (purchase logged)')
    }
    dialog.value = false
    await fetchStockItems()
  } catch (e) {
    console.error(e)
    showToast('Error saving stock', 'error')
  }
}

const confirmDelete = (item) => {
  deleteId.value = item.id
  deleteDialog.value = true
}

const performDelete = async () => {
  try {
    await axios.delete(`${API}/${deleteId.value}`)
    showToast('Deleted successfully')
    await fetchStockItems()
  } catch (e) {
    showToast('Error deleting', 'error')
  }
  deleteDialog.value = false
}

const filteredStock = computed(() =>
  stockList.value.filter(item =>
    Object.values(item).some(val => String(val ?? '')
      .toLowerCase()
      .includes(search.value.toLowerCase()))
  )
)

onMounted(fetchStockItems)
</script>
